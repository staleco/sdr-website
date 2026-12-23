import { workerSender } from "../email/delivery/cloudflare";
import { createWaitlistApp, unavailable } from "./app";
import { processMail } from "./mail";
import { marketingHost, workerAdmission } from "./origins";
import type { Query } from "./registrations";
import { workerVerifier } from "./turnstile";
import { cleanVerification } from "./verification";

type Settings = Partial<Omit<Env, "WAITLIST_DB">>;

function waitlistMail(env: Settings) {
  const origin = env.WAITLIST_ORIGIN;
  if (!origin || !marketingHost(origin)) return;
  const send = workerSender(env);
  if (send) return { origin, send };
}

export function canSend(env: Settings) {
  return env.WAITLIST_DISPATCH === "true" && !!waitlistMail(env);
}

export function handlePublicRequest(request: Request, env: Settings, query: Query | undefined) {
  const limiter = env.SIGNUP_LIMIT;
  if (!query || typeof limiter?.limit !== "function") return unavailable();
  const enabled = env.WAITLIST_INTAKE === "true" && canSend(env);
  return createWaitlistApp({
    admits: workerAdmission(env.WAITLIST_ORIGIN),
    verify: enabled ? workerVerifier(env) : undefined,
    limit: (key) => limiter.limit({ key }),
    query,
  }).fetch(request);
}

export async function runMaintenance(env: Settings, query: Query) {
  if (env.WAITLIST_DISPATCH !== "true") return cleanVerification(query, Date.now());
  // A broken binding still runs retention but fails the scheduled invocation.
  await processMail(query, waitlistMail(env));
}
