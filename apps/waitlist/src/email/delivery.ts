import type { Query } from "../registrations.ts";
import { normalizeEmail } from "../submission.ts";
import { publicHostname } from "../turnstile.ts";
import { cleanVerification } from "../verification.ts";
import { type Receipt, confirmation } from "./confirmation.ts";
import { type Outcome, claimReceipt, expireClaims, finishReceipt } from "./outbox.ts";
import {
  claimVerification,
  expireVerifications,
  finishVerification,
} from "./verification-outbox.ts";
import { verification } from "./verification.ts";

export interface Delivery {
  origin: string;
  send: (receipt: Receipt) => Promise<void>;
}

export interface MailConfig {
  WAITLIST_MAIL?: SendEmail;
  WAITLIST_FROM?: string;
  WAITLIST_ORIGIN?: string;
}

export function workerDelivery(config: MailConfig): Delivery | undefined {
  const { WAITLIST_MAIL: mail, WAITLIST_ORIGIN: origin } = config;
  const from = normalizeEmail(config.WAITLIST_FROM ?? "");
  if (!mail || !from || !origin?.startsWith("https://")) return;
  if (!publicHostname(origin.slice("https://".length))) return;
  return {
    origin,
    async send(receipt) {
      await mail.send({ ...receipt, from: { name: "Stale Co.", email: from } });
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

async function sendVerification(query: Query, delivery: Delivery, clock: () => number) {
  const claim = await claimVerification(query, clock);
  if (!claim) return false;
  const message = verification(delivery.origin, claim.token, claim.expiresAt, claim.message);
  const outcome = await deliver(delivery, { ...message, to: claim.to });
  await finishVerification(query, claim, outcome, clock());
  return true;
}

async function sendWelcome(query: Query, delivery: Delivery, seconds: () => number) {
  const claim = await claimReceipt(query, seconds());
  if (!claim) return false;
  const message = confirmation(delivery.origin, claim.token);
  const outcome = await deliver(delivery, { ...message, to: claim.to });
  await finishReceipt(query, claim, outcome, seconds());
  return true;
}

export async function processMail(query: Query, delivery: Delivery | undefined, clock = Date.now) {
  await cleanVerification(query, clock());
  if (!delivery) throw new Error("Waitlist mail is not configured");
  const seconds = () => Math.floor(clock() / 1000);
  await expireClaims(query, seconds());
  await expireVerifications(query, clock());
  // Alternate queues under one ten-message budget so neither can starve the other.
  const queues = [
    () => sendVerification(query, delivery, clock),
    () => sendWelcome(query, delivery, seconds),
  ];
  let remaining = 10;
  while (remaining > 0) {
    const next = queues.shift();
    if (!next) break;
    if (await next()) {
      queues.push(next);
      remaining--;
    }
  }
}
