import { type WaitlistSearch, isWaitlistPage } from "@staleco/sdr-api-client/waitlist";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openDatabase } from "../../scripts/local-server";
import type { SendMessage } from "../email/delivery/send";
import { processMail } from "./mail";
import type { Query } from "./registrations";
import { reviewWaitlist } from "./review";
import { cleanVerification, confirmEmail, requestVerification } from "./verification";

let db: ReturnType<typeof openDatabase>;
const query: Query = async (sql, ...args) => db.prepare(sql).all(...args);
const actor = "user_admin";
const email = "reader@example.test";
const invite = { actor, action: "invite", email };
const auditRetention = 30 * 86_400_000;
const signal = new AbortController().signal;
const send = vi.fn<SendMessage>();
const drain = (now: number) =>
  processMail(query, { origin: "https://sdr.example", send }, () => now);
const events = () => db.prepare("SELECT * FROM waitlist_admin_events ORDER BY occurred_at").all();

async function list(options: Partial<WaitlistSearch> = {}) {
  const filter = { status: "all", invitation: "all", search: "", after: 0, ...options };
  const page = await reviewWaitlist(query, { action: "search", filter });
  if (!isWaitlistPage(page)) throw new Error("Invalid list");
  return page;
}

function link(index = 0) {
  const receipt = send.mock.calls[index]?.[0];
  const token = receipt?.text.match(/verify#([a-f0-9]{64})/)?.[1];
  if (!receipt || !token) throw new Error("Missing mail");
  return { receipt, token };
}

beforeEach(() => {
  db = openDatabase(":memory:");
  send.mockReset().mockResolvedValue(undefined);
});
afterEach(() => db.close());

it.each(["add", "invite"])(
  "%s requires explicit confirmation and queues one welcome",
  async (action) => {
    expect(await reviewWaitlist(query, { ...invite, action }, 0)).toBe("ok");
    expect(await reviewWaitlist(query, { ...invite, email: email.toUpperCase() }, 1)).toBe(
      "conflict",
    );
    await drain(1);
    const { receipt, token } = link();
    for (const body of [receipt.text, receipt.html]) {
      expect(body).toContain(action === "invite" ? "Stale Co. invites" : "An SDR administrator");
      expect(body).toContain(`/verify#${token}`);
      expect(body).toContain("This is an automated email. Please do not reply.");
    }
    const pending = await list();
    expect(pending.totals).toEqual({ confirmed: 0, pending: 1 });
    expect(pending.entries[0]).toMatchObject({
      canResend: true,
      invitation: action === "invite" ? "sent" : "none",
    });
    expect(await confirmEmail(query, { token }, signal, () => 2)).toBe("joined");
    expect(await confirmEmail(query, { token }, signal, () => 3)).toBe("already_confirmed");
    const confirmed = await list();
    expect(confirmed.totals).toEqual({ confirmed: 1, pending: 0 });
    expect(confirmed.entries[0]).toMatchObject({
      canResend: false,
      invitation: action === "invite" ? "accepted" : "none",
    });
    expect(await reviewWaitlist(query, invite, 4)).toBe("conflict");
    expect(
      await reviewWaitlist(query, { actor, action: "remove", id: pending.entries[0]?.id }, 5),
    ).toBe("conflict");
    await drain(6);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]?.[0].text).toContain("/unsubscribe#");
    expect(
      await reviewWaitlist(query, { actor, action: "remove", id: confirmed.entries[0]?.id }, 7),
    ).toBe("ok");
    expect((await list()).entries).toEqual([]);
    expect(db.prepare("SELECT * FROM waitlist_links").all()).toEqual([]);
    expect(await confirmEmail(query, { token }, signal, () => 8)).toBe("invalid");
    expect(events()).toEqual([
      { actor, action, target: pending.entries[0]?.id, occurred_at: 0 },
      { actor, action: "remove", target: confirmed.entries[0]?.id, occurred_at: 7 },
    ]);
    expect(db.prepare("SELECT * FROM waitlist_commands").all()).toEqual([]);
  },
);

it("enforces concurrent resends, rotates links and shares the rolling window with signup", async () => {
  await reviewWaitlist(query, invite, 0);
  await drain(1);
  const resend = (time: number) => reviewWaitlist(query, { actor, action: "resend", id: 1 }, time);
  expect(await resend(59999)).toBe("limited");
  expect(await Promise.all([resend(60000), resend(60000)])).toEqual(["ok", "limited"]);
  expect(await confirmEmail(query, { token: link().token }, signal, () => 60001)).toBe("invalid");
  for (let n = 2; n <= 5; n++) expect(await resend(n * 60000)).toBe("ok");
  await drain(300001);
  expect(await resend(360000)).toBe("limited");
  await requestVerification(query, email, 360000);
  expect(await confirmEmail(query, { token: link(1).token }, signal, () => 360001)).toBe("joined");
});

it("allows independent public signup and prevents admin resends replacing public links", async () => {
  await reviewWaitlist(query, invite, 0);
  await requestVerification(query, email, 60000);
  expect(await reviewWaitlist(query, { actor, action: "resend", id: 1 }, 120000)).toBe("conflict");
  await drain(120001);
  expect(link().receipt.subject).toMatch(/^Confirm/);
  expect(await confirmEmail(query, { token: link().token }, signal, () => 120002)).toBe("joined");
  expect((await list()).entries[0]?.invitation).toBe("none");
});

it("cancels pending work and never removes a re-registration with a stale id", async () => {
  await reviewWaitlist(query, invite, 0);
  const remove = { actor, action: "remove", id: 1 };
  expect(await reviewWaitlist(query, remove, 1)).toBe("ok");
  await drain(2);
  expect(send).not.toHaveBeenCalled();
  await requestVerification(query, email, 3);
  expect(await reviewWaitlist(query, remove, 4)).toBe("conflict");
  expect((await list()).entries).toHaveLength(1);
  await cleanVerification(query, auditRetention + 1);
  expect(events()).toEqual([]);
  expect((await list()).entries).toEqual([]);
});

it("retains each successful admin action until exactly 30 days after that action", async () => {
  expect(await reviewWaitlist(query, invite, 0)).toBe("ok");
  expect(await reviewWaitlist(query, { actor, action: "remove", id: 1 }, 1)).toBe("ok");

  await cleanVerification(query, auditRetention - 1);
  expect(events()).toHaveLength(2);
  await cleanVerification(query, auditRetention);
  expect(events()).toMatchObject([{ action: "remove", occurred_at: 1 }]);
  await cleanVerification(query, auditRetention + 1);
  expect(events()).toEqual([]);
});

it("drains overdue audit records in batches without deleting a newer action", async () => {
  const insert = db.prepare(`INSERT INTO waitlist_admin_events (actor, action, target, occurred_at)
    VALUES (?, 'remove', ?, ?)`);
  for (let n = 0; n < 102; n++) insert.run(`user_test_${n}`, n + 1, n);

  const now = auditRetention + 100;
  await cleanVerification(query, now);
  expect(events()).toMatchObject([{ occurred_at: 100 }, { occurred_at: 101 }]);
  for (let run = 0; run < 2; run++) {
    await cleanVerification(query, now);
    expect(events()).toMatchObject([{ occurred_at: 101 }]);
  }
});

it("paginates mixed entries and filters by literal email, membership and invitation", async () => {
  for (let n = 0; n < 21; n++) await requestVerification(query, `a${n}@example.test`, n);
  await query("INSERT INTO waitlist (email, status) VALUES ('A_1@example.test','invited')");
  await reviewWaitlist(query, invite, 1);
  const first = await list();
  expect(first.hasMore).toBe(true);
  expect(first.entries).toHaveLength(20);
  const next = await list({ after: first.entries[19]?.id });
  expect(next.entries.map((row) => row.id)).toEqual([21, 22, 23]);
  expect(next.hasMore).toBe(false);
  expect((await list({ search: "a_1", status: "confirmed" })).entries[0]?.invitation).toBe(
    "legacy",
  );
  expect((await list({ invitation: "queued" })).entries.map((row) => row.email)).toEqual([email]);
  expect(await list({ search: "%" })).toEqual({
    entries: [],
    hasMore: false,
    totals: { confirmed: 1, pending: 22 },
  });
});

it("bounds writes per actor and rolls back an unauditable invitation", async () => {
  expect(await reviewWaitlist(query, { ...invite, email: "invalid" })).toBe("invalid");
  for (let n = 0; n < 10; n++) {
    expect(await reviewWaitlist(query, { ...invite, email: `a${n}@example.test` }, 0)).toBe("ok");
  }
  expect(await reviewWaitlist(query, invite, 59999)).toBe("limited");
  db.exec(`CREATE TRIGGER fail BEFORE INSERT ON waitlist_admin_events
    BEGIN SELECT RAISE(ABORT, 'failure'); END`);
  await expect(reviewWaitlist(query, invite, 60000)).rejects.toThrow();
  expect((await list()).totals.pending).toBe(10);
  expect(events()).toHaveLength(10);
});
