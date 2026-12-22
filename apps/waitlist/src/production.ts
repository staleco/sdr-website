import { createWaitlistApp, unavailable } from "./app";
import { processMail, workerDelivery } from "./email/delivery";
import { workerAdmission } from "./origins";
import type { Query } from "./registrations";
import { workerVerifier } from "./turnstile";
import { cleanVerification } from "./verification";

type Settings = Partial<Omit<Env, "WAITLIST_DB">>;

export function canSend(env: Settings) {
  return env.WAITLIST_DISPATCH === "true" && !!workerDelivery(env);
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
  await processMail(query, workerDelivery(env));
}
