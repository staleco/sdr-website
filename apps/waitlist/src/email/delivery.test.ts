import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase } from "../../scripts/local-server";
import { type Query, purgeClosedBatch, removeRegistration } from "../registrations";
import { unsubscribe } from "../unsubscribe";
import type { Receipt } from "./confirmation";
import { processMail, workerDelivery } from "./delivery";
import { claimReceipt, finishReceipt } from "./outbox";

const REGISTER = `INSERT INTO waitlist (email, confirmation, due_at)
  VALUES (?, 'queued', unixepoch()) ON CONFLICT(email) DO NOTHING`;
const address = "reader@example.test";
const origin = "https://sdr.example";
const send = vi.fn<(message: Receipt) => Promise<void>>();
let db: ReturnType<typeof openDatabase>;
const query: Query = async (sql, ...args) => db.prepare(sql).all(...args);
const entry = () => db.prepare("SELECT * FROM waitlist").get();
const links = () => db.prepare("SELECT * FROM waitlist_links").all();
const processAt = (seconds: number) => processMail(query, { origin, send }, () => seconds * 1000);

function tokenFrom(receipt?: Receipt) {
  const token = receipt?.text.match(/unsubscribe#([a-f0-9]{64})/)?.[1];
  if (!token) throw new Error("Missing unsubscribe link");
  return token;
}

describe("confirmation delivery and retention", () => {
  beforeEach(async () => {
    db = openDatabase(":memory:");
    await query(REGISTER, address);
    db.exec("UPDATE waitlist SET due_at = 0");
    send.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    db.close();
  });

  it("claims once across concurrent drains and duplicate signups, retaining only hashes", async () => {
    await Promise.all([processAt(1), processAt(1)]);
    await query(REGISTER, address.toUpperCase());
    await processAt(1000);
    expect(send).toHaveBeenCalledOnce();
    const message = send.mock.calls[0]?.[0];
    const token = tokenFrom(message);
    expect(message?.to).toBe(address);
    const notice = "This is an automated email. Please do not reply.";
    expect(message?.html).toContain(notice);
    expect(message?.text).toContain(notice);
    expect(message?.html).toContain(`${origin}/unsubscribe#${token}`);
    expect(message?.html).toContain(`${origin}/privacy`);
    expect(message?.text).toContain(`${origin}/privacy`);
    expect(entry()).toMatchObject({ confirmation: "sent", sent_at: 1, claim: null, due_at: null });
    expect(links()).toHaveLength(1);
    expect(JSON.stringify([entry(), links()])).not.toContain(token);
  });

  it("backs off, stops after the third failure and never requeues on duplicate signup", async () => {
    send.mockRejectedValue(new Error("synthetic provider error"));
    await processAt(0);
    await processAt(59);
    expect(send).toHaveBeenCalledOnce();
    await processAt(60);
    await processAt(359);
    expect(send).toHaveBeenCalledTimes(2);
    await processAt(360);
    await query(REGISTER, address);
    await processAt(999);
    expect(send).toHaveBeenCalledTimes(3);
    expect(entry()).toMatchObject({ confirmation: "failed", due_at: null, claim: null });
  });

  it("recovers a stalled send without invalidating a possibly delivered link", async () => {
    vi.useFakeTimers();
    send.mockImplementationOnce(() => new Promise(() => {}));
    const stalled = processAt(0);
    await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
    await vi.advanceTimersByTimeAsync(10_000);
    await stalled;
    await processAt(60);
    expect(entry()?.confirmation).toBe("sent");
    const token = tokenFrom(send.mock.calls[0]?.[0]);
    expect(token).not.toBe(tokenFrom(send.mock.calls[1]?.[0]));
    const signal = new AbortController().signal;
    await unsubscribe(query, { token }, signal);
    expect(entry()).toBeUndefined();
    expect(links()).toEqual([]);
    await query(REGISTER, address);
    await unsubscribe(query, { token }, signal);
    expect(entry()?.confirmation).toBe("queued");
  });

  it("recovers expired leases and ignores stale acknowledgements, including after rejoin", async () => {
    const first = await claimReceipt(query, 0);
    if (!first) throw new Error("Expected a claim");
    expect(await claimReceipt(query, 119)).toBeUndefined();
    await claimReceipt(query, 120);
    await finishReceipt(query, first, "sent", 121);
    expect(entry()?.confirmation).toBe("sending");
    await claimReceipt(query, 240);
    await processAt(360);
    expect(entry()?.confirmation).toBe("failed");
    await removeRegistration(query, address.toUpperCase());
    await query(REGISTER, address);
    await finishReceipt(query, first, "sent", 361);
    expect(entry()?.confirmation).toBe("queued");
    expect(links()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("cancels pending retries on unsubscribe and removes every related link", async () => {
    send.mockRejectedValueOnce(new Error("lost acknowledgement"));
    await processAt(0);
    const token = tokenFrom(send.mock.calls[0]?.[0]);
    await unsubscribe(query, { token }, new AbortController().signal);
    await processAt(300);
    expect(entry()).toBeUndefined();
    expect(links()).toEqual([]);
    expect(send).toHaveBeenCalledOnce();
  });

  it("bounds each drain and closure batch and clears queued and sent entries together", async () => {
    for (let i = 0; i < 100; i++) await query(REGISTER, `guest${i}@example.test`);
    db.exec("UPDATE waitlist SET due_at = 0");
    await processAt(0);
    expect(send).toHaveBeenCalledTimes(10);
    expect(await purgeClosedBatch(query, "waitlist-closed")).toBe(100);
    expect(await purgeClosedBatch(query, "waitlist-closed")).toBe(1);
    expect(await purgeClosedBatch(query, "waitlist-closed")).toBe(0);
    expect(links()).toEqual([]);
  });

  it("sends without Reply-To and stops for suppressed recipients", async () => {
    const suppression = Object.assign(new Error("suppression"), { code: "E_RECIPIENT_SUPPRESSED" });
    const mail = vi.fn(async (_message: EmailMessage | EmailMessageBuilder) => {
      throw suppression;
    });
    const config = {
      WAITLIST_MAIL: { send: mail },
      WAITLIST_FROM: "no-reply@sdr.staleco.com",
      WAITLIST_ORIGIN: origin,
    };
    for (const value of ["https://localhost", "http://sdr.example", `${origin}/path`, ""]) {
      expect(workerDelivery({ ...config, WAITLIST_ORIGIN: value })).toBeUndefined();
    }
    expect(workerDelivery({ ...config, WAITLIST_FROM: "" })).toBeUndefined();
    expect(workerDelivery({ ...config, WAITLIST_FROM: "other@example.test" })).toBeUndefined();
    const delivery = workerDelivery(config);
    if (!delivery) throw new Error("Expected mail configuration");
    await processMail(query, delivery);
    expect(mail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: address,
        from: { name: "Stale Co.", email: config.WAITLIST_FROM },
      }),
    );
    expect(mail.mock.calls[0]?.[0]).not.toHaveProperty("replyTo");
    expect(entry()?.confirmation).toBe("failed");
  });
});
