import { createWaitlistApp } from "./app";

export default {
  fetch(request: Request, env: Env) {
    return createWaitlistApp({
      limit: (key) => env.SIGNUP_LIMIT.limit({ key }),
      insert: (sql, email) => env.WAITLIST_DB.prepare(sql).bind(email).run(),
    }).fetch(request);
  },
} satisfies ExportedHandler<Env>;
