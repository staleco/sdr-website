import { type SendMessage, deliver } from "../email/delivery/send.ts";
import { confirmation } from "../email/templates/waitlist/confirmation.ts";
import { verification } from "../email/templates/waitlist/verification.ts";
import { claimReceipt, expireClaims, finishReceipt } from "./outbox.ts";
import type { Query } from "./registrations.ts";
import {
  claimVerification,
  expireVerifications,
  finishVerification,
} from "./verification-outbox.ts";
import { cleanVerification } from "./verification.ts";

interface WaitlistMail {
  origin: string;
  send: SendMessage;
}

async function sendVerification(query: Query, delivery: WaitlistMail, clock: () => number) {
  const claim = await claimVerification(query, clock);
  if (!claim) return false;
  const message = verification(delivery.origin, claim.token, claim.expiresAt, claim.message);
  const outcome = await deliver(delivery.send, { ...message, to: claim.to });
  await finishVerification(query, claim, outcome, clock());
  return true;
}

async function sendWelcome(query: Query, delivery: WaitlistMail, seconds: () => number) {
  const claim = await claimReceipt(query, seconds());
  if (!claim) return false;
  const message = confirmation(delivery.origin, claim.token);
  const outcome = await deliver(delivery.send, { ...message, to: claim.to });
  await finishReceipt(query, claim, outcome, seconds());
  return true;
}

export async function processMail(
  query: Query,
  delivery: WaitlistMail | undefined,
  clock = Date.now,
) {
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
