import { createWaitlistApp } from "./app";
import { type MailConfig, processMail, workerDelivery } from "./email/delivery";
import type { Query } from "./registrations";
import { type TurnstileConfig, workerVerifier } from "./turnstile";

type WaitlistEnv = Env & TurnstileConfig & MailConfig;

function database(db: D1Database): Query {
  return async (sql, ...args) => {
    const statement = db.prepare(sql);
    const result = await (args.length ? statement.bind(...args) : statement).all();
    if (result.success !== true) throw new Error("Waitlist storage unavailable");
    return result.results;
  };
}

export default {
  fetch(request: Request, env: WaitlistEnv) {
    return createWaitlistApp({
      verify: workerVerifier(env),
      limit: (key) => env.SIGNUP_LIMIT.limit({ key }),
      query: database(env.WAITLIST_DB),
    }).fetch(request);
  },
  async scheduled(_event, env: WaitlistEnv) {
    try {
      await processMail(database(env.WAITLIST_DB), workerDelivery(env));
    } catch {
      throw new Error("Waitlist mail processing unavailable");
    }
  },
} satisfies ExportedHandler<WaitlistEnv>;
