import type { Query } from "../registrations.ts";
import { normalizeEmail } from "../submission.ts";
import { publicHostname } from "../turnstile.ts";
import { type Receipt, confirmation } from "./confirmation.ts";
import { type Outcome, claimReceipt, expireClaims, finishReceipt } from "./outbox.ts";

export interface Delivery {
  origin: string;
  send: (receipt: Receipt) => Promise<void>;
}

export interface MailConfig {
  WAITLIST_MAIL?: SendEmail;
  WAITLIST_FROM?: string;
  WAITLIST_REPLY_TO?: string;
  WAITLIST_ORIGIN?: string;
}

export function workerDelivery(config: MailConfig): Delivery | undefined {
  const { WAITLIST_MAIL: mail, WAITLIST_ORIGIN: origin } = config;
  const from = normalizeEmail(config.WAITLIST_FROM ?? "");
  const replyTo = normalizeEmail(config.WAITLIST_REPLY_TO ?? "");
  if (!mail || !from || !replyTo || !origin?.startsWith("https://")) return;
  if (!publicHostname(origin.slice("https://".length))) return;
  return {
    origin,
    async send(receipt) {
      await mail.send({ ...receipt, from: { name: "Stale Co.", email: from }, replyTo });
    },
  };
}

async function deliver(delivery: Delivery, receipt: Receipt): Promise<Outcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"retry">((resolve) => {
    timer = setTimeout(() => resolve("retry"), 10_000);
  });
  try {
    return await Promise.race([delivery.send(receipt).then(() => "sent" as const), deadline]);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "E_RECIPIENT_SUPPRESSED" || code === "E_VALIDATION_ERROR") return "failed";
    return "retry";
  } finally {
    clearTimeout(timer);
  }
}

export async function processReceipts(query: Query, delivery: Delivery, clock = Date.now) {
  const now = () => Math.floor(clock() / 1000);
  await expireClaims(query, now());
  for (let i = 0; i < 10; i++) {
    const claim = await claimReceipt(query, now());
    if (!claim) break;
    const receipt = confirmation(delivery.origin, claim.token);
    const outcome = await deliver(delivery, { ...receipt, to: claim.to });
    await finishReceipt(query, claim, outcome, now());
  }
}
