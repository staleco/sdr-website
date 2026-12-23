import { WorkerEntrypoint } from "cloudflare:workers";
import { canSend, handlePublicRequest, runMaintenance } from "./waitlist/production";
import type { Query } from "./waitlist/registrations";
import { reviewWaitlist } from "./waitlist/review";

function database(db: D1Database): Query {
  return async (sql, ...args) => {
    const statement = db.prepare(sql);
    const result = await (args.length ? statement.bind(...args) : statement).all();
    if (result.success !== true) throw new Error("Waitlist storage unavailable");
    return result.results;
  };
}

// Only a binding to this named entrypoint can reach review operations.
export class WaitlistAdmin extends WorkerEntrypoint<Env> {
  async review(command: unknown) {
    try {
      return await reviewWaitlist(
        database(this.env.WAITLIST_DB),
        command,
        Date.now(),
        canSend(this.env),
      );
    } catch {
      throw new Error("Waitlist review unavailable");
    }
  }
}

export default {
  fetch(request: Request, env: Env) {
    const db = env.WAITLIST_DB;
    return handlePublicRequest(
      request,
      env,
      typeof db?.prepare === "function" ? database(db) : undefined,
    );
  },
  async scheduled(_event, env: Env) {
    try {
      await runMaintenance(env, database(env.WAITLIST_DB));
    } catch {
      throw new Error("Waitlist mail processing unavailable");
    }
  },
} satisfies ExportedHandler<Env>;
