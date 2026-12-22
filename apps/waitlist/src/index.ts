import { createWaitlistApp } from "./app";
import { type TurnstileConfig, workerVerifier } from "./turnstile";

type WaitlistEnv = Env & TurnstileConfig;

export default {
  fetch(request: Request, env: WaitlistEnv) {
    return createWaitlistApp({
      verify: workerVerifier(env),
      limit: (key) => env.SIGNUP_LIMIT.limit({ key }),
      insert: (sql, email) => env.WAITLIST_DB.prepare(sql).bind(email).run(),
    }).fetch(request);
  },
} satisfies ExportedHandler<WaitlistEnv>;
