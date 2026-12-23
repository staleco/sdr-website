import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase } from "../../scripts/local-server";
import type { SendMessage } from "../email/delivery/send";
import { processMail } from "./mail";
import { type Query, purgeClosedBatch, removeRegistration } from "./registrations";
import { unsubscribe } from "./unsubscribe";
import { cleanVerification, confirmEmail, requestVerification } from "./verification";
import { claimVerification, finishVerification } from "./verification-outbox";

const address = "reader@example.test";
const day = 86_400_000;
const signal = new AbortController().signal;
const send = vi.fn<SendMessage>();
const delivery = { origin: "https://sdr.example", send };
let db: ReturnType<typeof openDatabase>;
const query: Query = async (sql, ...args) => db.prepare(sql).all(...args);
const request = (now: number) => requestVerification(query, address, now);
const pending = () => db.prepare("SELECT * FROM waitlist_requests").get();
const members = () => db.prepare("SELECT * FROM waitlist").all();
const resends = () => db.prepare("SELECT * FROM waitlist_resends").all();
const drain = (now: number) => processMail(query, delivery, () => now);
const confirm = (token: string, now: number) => confirmEmail(query, { token }, signal, () => now);

function message(index = 0) {
  const mail = send.mock.calls[index]?.[0];
  const token = mail?.text.match(/verify#([a-f0-9]{64})/)?.[1];
  if (!mail || !token) throw new Error("Missing verification email");
  return { mail, token };
}

function removalToken() {
  const token = send.mock.calls[1]?.[0].text.match(/unsubscribe#([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error("Missing unsubscribe link");
  return token;
}

beforeEach(async () => {
  db = openDatabase(":memory:");
  send.mockReset().mockResolvedValue(undefined);
  await request(0);
});

afterEach(() => db.close());

describe("verification delivery", () => {
  it("sends one private verification, never a receipt, before confirmation", async () => {
    await Promise.all([drain(1), drain(1)]);
    expect(send).toHaveBeenCalledOnce();
    const { mail, token } = message();
    expect(mail.subject).toBe("Confirm your email to join the SDR waitlist");
    expect(mail.to).toBe(address);
    for (const content of [mail.html, mail.text]) {
      expect(content).toContain(`${delivery.origin}/verify#${token}`);
      expect(content).toContain(new Date(day).toUTCString());
      expect(content).toContain("This is an automated email. Please do not reply.");
      expect(content).toContain("support@sdr.staleco.com");
      expect(content).not.toMatch(/unsubscribe|reader@/);
    }
    expect(mail.html).toContain('href="mailto:support@sdr.staleco.com"');
    expect(pending()).toMatchObject({ delivery: "sent", digest: expect.any(String) });
    expect(JSON.stringify(pending())).not.toContain(token);
    expect(members()).toEqual([]);
    await unsubscribe(query, { token }, signal);
    expect(pending()?.delivery).toBe("sent");
  });

  it("rotates after a lost acknowledgement without extending expiry or using resends", async () => {
    send.mockRejectedValueOnce(new Error("provider unavailable"));
    await drain(500);
    await drain(60_499);
    expect(send).toHaveBeenCalledOnce();
    await drain(60_500);
    expect(send).toHaveBeenCalledTimes(2);
    expect(resends()).toEqual([]);
    expect(pending()).toMatchObject({ attempts: 2, requested_at: 0, expires_at: day });
    expect(await confirm(message().token, 60_501)).toBe("invalid");
    expect(await confirm(message(1).token, day)).toBe("expired");
    expect(members()).toEqual([]);
  });

  it("stops after three attempts and never sends a link past its deadline", async () => {
    send.mockRejectedValue(new Error("unavailable"));
    for (const time of [0, 60_000, 359_999, 360_000, 900_000]) await drain(time);
    expect(send).toHaveBeenCalledTimes(3);
    expect(pending()).toMatchObject({ delivery: "failed", due_at: null });
    await request(day);
    await drain(2 * day);
    expect(send).toHaveBeenCalledTimes(3);
    expect(pending()).toMatchObject({ delivery: "failed", due_at: null });
  });

  it("recovers a lease and ignores a stale result after replacement", async () => {
    const first = await claimVerification(query, () => 0);
    if (!first) throw new Error("Expected claim");
    expect(await claimVerification(query, () => 119_999)).toBeUndefined();
    await drain(120_000);
    expect(await confirm(first.token, 120_001)).toBe("invalid");
    await request(120_002);
    await finishVerification(query, first, "failed", 120_003);
    expect(pending()).toMatchObject({ delivery: "queued", attempts: 0, digest: null });
  });

  it("shares the ten-message budget across both queues under load", async () => {
    for (let index = 0; index < 10; index++) {
      await requestVerification(query, `new${index}@example.test`, 0);
      await query(
        "INSERT INTO waitlist (email, confirmation, due_at) VALUES (?, 'queued', 0)",
        `member${index}@example.test`,
      );
    }
    await drain(0);
    expect(send).toHaveBeenCalledTimes(10);
    expect(send.mock.calls.filter(([mail]) => mail.text.includes("/verify#"))).toHaveLength(5);
    expect(send.mock.calls.filter(([mail]) => mail.text.includes("/unsubscribe#"))).toHaveLength(5);
  });
});

describe("membership", () => {
  it("accepts a delayed link one millisecond before expiry and queues only one welcome", async () => {
    await drain(day - 5000);
    const { token } = message();
    const results = await Promise.all([confirm(token, day - 1), confirm(token, day - 1)]);
    expect(results.sort()).toEqual(["already_confirmed", "joined"]);
    expect(pending()).toBeUndefined();
    expect(members()).toMatchObject([
      { email: address, status: "pending", confirmation: "queued" },
    ]);
    await request(day);
    await drain(day);
    expect(await confirm(token, day)).toBe("invalid");
    expect(db.prepare("SELECT * FROM waitlist_verified").all()).toEqual([]);
    await drain(2 * day);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]?.[0].subject).toBe("You're on the SDR waitlist");
    expect(members()).toMatchObject([{ confirmation: "sent" }]);
  });

  it("rolls back the entire insert if consumption fails and permits a retry", async () => {
    await drain(0);
    const { token } = message();
    db.exec(`CREATE TRIGGER fail_consume BEFORE DELETE ON waitlist_requests
      BEGIN SELECT RAISE(ABORT, 'rollback'); END`);
    await expect(confirm(token, 123)).rejects.toThrow("rollback");
    expect(members()).toEqual([]);
    expect(pending()).toBeDefined();
    db.exec("DROP TRIGGER fail_consume");
    expect(await confirm(token, 456)).toBe("joined");
  });

  it("never lets an old verification or unsubscribe link enroll or remove a new member", async () => {
    await drain(0);
    const { token } = message();
    await confirm(token, 1);
    await drain(2);
    const leave = removalToken();
    await unsubscribe(query, { token }, signal);
    expect(members()).toHaveLength(1);
    await unsubscribe(query, { token: leave }, signal);
    expect(members()).toEqual([]);
    await request(3);
    await drain(4);
    expect(await confirm(token, 5)).toBe("invalid");
    expect(await confirm(leave, 5)).toBe("invalid");
    expect(await confirm(message(2).token, 5)).toBe("joined");
    await unsubscribe(query, { token: leave }, signal);
    expect(members()).toHaveLength(1);
  });
});

describe("resends and retention", () => {
  it("enforces cooldown and a rolling five resends across concurrent case variants", async () => {
    await drain(0);
    const original = pending();
    await request(59_999);
    expect(pending()).toEqual(original);
    await Promise.all([request(60_000), requestVerification(query, address.toUpperCase(), 60_000)]);
    expect(resends()).toHaveLength(1);
    expect(await confirm(message().token, 60_000)).toBe("invalid");
    for (let i = 2; i <= 5; i++) await request(i * 60_000);
    await drain(300_000);
    const latest = pending();
    expect(latest?.requested_at).toBe(300_000);
    expect(resends()).toHaveLength(5);
    await request(360_000);
    await request(day + 59_999);
    expect(pending()).toEqual(latest);
    await request(day + 60_000);
    expect(resends()).toHaveLength(5);
    expect(pending()?.requested_at).toBe(day + 60_000);
    expect(await confirm(message(1).token, day + 60_000)).toBe("invalid");
    await drain(day + 60_000);
    expect(await confirm(message(2).token, day + 60_001)).toBe("joined");
    expect(resends()).toEqual([]);
  });

  it("purges at seven days from the last accepted request, even without mail configured", async () => {
    await request(60_000);
    await request(61_000);
    await drain(70_000);
    expect(await confirm(message().token, day + 60_000)).toBe("expired");
    await cleanVerification(query, 7 * day + 59_999);
    expect(pending()).toBeDefined();
    await expect(processMail(query, undefined, () => 7 * day + 60_000)).rejects.toThrow();
    expect(pending()).toBeUndefined();
    expect(resends()).toEqual([]);
    expect(await confirm(message().token, 7 * day + 60_001)).toBe("invalid");
  });

  it("expires only the replay marker, preserving membership and the removal link", async () => {
    await drain(0);
    const { token } = message();
    expect(await confirm(token, 1)).toBe("joined");
    await drain(2);
    const leave = removalToken();

    await cleanVerification(query, day - 1);
    expect(await confirm(token, day - 1)).toBe("already_confirmed");
    await cleanVerification(query, day);
    expect(await confirm(token, day)).toBe("invalid");
    expect(db.prepare("SELECT count(*) AS n FROM waitlist_verified").get()?.n).toBe(0);
    expect(members()).toMatchObject([{ confirmation: "sent" }]);
    await unsubscribe(query, { token: leave }, signal);
    expect(members()).toEqual([]);
  });

  it("cleans up to 100 pending requests and 100 replay markers independently per run", async () => {
    // The fixture already has one pending request at time zero.
    for (let n = 0; n < 102; n++) {
      if (n > 0) await requestVerification(query, `pending${n}@example.test`, n);
      const member = `member${n}@example.test`;
      await query("INSERT INTO waitlist (email) VALUES (?)", member);
      await query(
        "INSERT INTO waitlist_verified (email, digest, expires_at) VALUES (?, ?, ?)",
        member,
        n.toString(16).padStart(64, "0"),
        7 * day + n,
      );
    }
    const now = 7 * day + 100;
    const requests = db.prepare("SELECT requested_at FROM waitlist_requests ORDER BY requested_at");
    const markers = db.prepare("SELECT expires_at FROM waitlist_verified ORDER BY expires_at");
    await cleanVerification(query, now);
    expect(requests.all()).toEqual([{ requested_at: 100 }, { requested_at: 101 }]);
    expect(markers.all()).toEqual([{ expires_at: now }, { expires_at: now + 1 }]);

    for (let run = 0; run < 2; run++) {
      await cleanVerification(query, now);
      expect(requests.all()).toEqual([{ requested_at: 101 }]);
      expect(markers.all()).toEqual([{ expires_at: now + 1 }]);
      expect(members()).toHaveLength(102);
    }
  });

  it("treats a stale request as new and cancels work on trusted removal and closure", async () => {
    await request(7 * day);
    expect(resends()).toEqual([]);
    await removeRegistration(query, address);
    expect(pending()).toBeUndefined();
    await request(8 * day);
    expect(await purgeClosedBatch(query, "waitlist-closed")).toBe(1);
    await drain(8 * day);
    expect(send).not.toHaveBeenCalled();
  });
});
