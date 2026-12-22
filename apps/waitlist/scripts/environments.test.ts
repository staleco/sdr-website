import { resolve } from "node:path";
import { expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";

// Read source configs with Wrangler's own inheritance rules, without starting a runtime.
function targets(env?: "staging") {
  function read(app: string) {
    const config = resolve(import.meta.dirname, "../..", app, "wrangler.jsonc");
    return unstable_readConfig({ config, env });
  }
  return {
    admin: read("admin"),
    waitlist: read("waitlist"),
    accounts: read("accounts"),
    marketing: read("marketing"),
  };
}

const production = targets();
const staging = targets("staging");
const stagingHost = "staging.sdr.staleco.com";

it("assigns the staging custom domain only to the staging marketing Worker", () => {
  expect(staging.marketing.name).toBe("sdr-marketing-staging");
  expect(staging.marketing.routes).toEqual([{ pattern: stagingHost, custom_domain: true }]);
  for (const worker of [...Object.values(production), ...Object.values(staging)]) {
    expect(worker.route).toBeUndefined();
    if (worker !== staging.marketing) expect(worker.routes ?? []).toEqual([]);
  }
});

it("restricts staging signup and Turnstile to the staging Marketing host", () => {
  expect(staging.waitlist.vars).toMatchObject({
    WAITLIST_ORIGIN: `https://${stagingHost}`,
    TURNSTILE_HOSTNAMES: stagingHost,
  });
  expect(production.waitlist.vars).toMatchObject({ WAITLIST_ORIGIN: "", TURNSTILE_HOSTNAMES: "" });
  for (const worker of [staging.waitlist, production.waitlist]) {
    expect(worker.vars).not.toHaveProperty("TURNSTILE_SECRET");
  }
});

it("targets only the provisioned waitlist database for staging migrations", () => {
  // Wrangler uses the configured UUID even if a different database has the expected name.
  expect(staging.waitlist.d1_databases).toMatchObject([
    {
      binding: "WAITLIST_DB",
      database_name: "sdr-waitlist-staging",
      database_id: "76f01496-92d6-42e4-b238-359cfa239f54",
      migrations_dir: "migrations",
    },
  ]);
});

it("keeps staging Workers, D1 storage and rate counters separate from production", () => {
  const names = [...Object.values(production), ...Object.values(staging)].map(
    (worker) => worker.name,
  );
  expect(new Set(names).size).toBe(names.length);
  const live = production.waitlist;
  const test = staging.waitlist;
  expect(test.d1_databases[0]?.database_id).not.toBe(live.d1_databases[0]?.database_id);
  expect(test.d1_databases[0]?.database_name).not.toBe(live.d1_databases[0]?.database_name);
  expect(test.ratelimits[0]?.namespace_id).not.toBe(live.ratelimits[0]?.namespace_id);
  expect(test.send_email[0]).toMatchObject({
    allowed_destination_addresses: [expect.stringMatching(/@example\.test$/)],
  });
  expect(live.send_email[0]).not.toHaveProperty("allowed_destination_addresses");
});

it.each([production, staging])(
  "restricts private management to its matching Worker (case %#)",
  (target) => {
    const { admin, waitlist, accounts, marketing } = target;
    expect(admin.d1_databases).toEqual([]);
    expect(admin.services).toEqual([
      expect.objectContaining({
        binding: "WAITLIST_ADMIN",
        service: waitlist.name,
        entrypoint: "WaitlistAdmin",
      }),
    ]);
    expect(admin.assets?.run_worker_first).toContain("/api/*");
    expect(admin.secrets?.required).toEqual(
      expect.arrayContaining(["CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "ADMIN_USER_IDS"]),
    );
    for (const app of [accounts, marketing]) {
      expect(app.services).toEqual([]);
      expect(app.main).toBeUndefined();
      expect(app.assets?.not_found_handling).toBe("single-page-application");
      expect(app.d1_databases).toEqual([]);
    }
    for (const worker of Object.values(target)) {
      expect(worker.workers_dev).toBe(false);
      expect(worker.preview_urls).toBe(false);
      expect(worker.observability?.redact_query_string).toBe(true);
      expect(worker.observability?.logs?.invocation_logs).toBe(false);
      expect(worker.observability?.traces?.enabled).toBe(false);
    }
  },
);

it.each([production.waitlist, staging.waitlist])(
  "ships paused with the bindings for cleanup and delivery (case %#)",
  (worker) => {
    expect(worker.vars).toMatchObject({ WAITLIST_INTAKE: "false", WAITLIST_DISPATCH: "false" });
    expect(worker.secrets?.required).toContain("TURNSTILE_SECRET");
    expect(worker.triggers.crons).toEqual(["* * * * *"]);
    expect(worker.d1_databases[0]).toMatchObject({
      binding: "WAITLIST_DB",
      database_id: expect.any(String),
      migrations_dir: "migrations",
    });
    expect(worker.ratelimits[0]).toMatchObject({
      name: "SIGNUP_LIMIT",
      simple: { limit: 10, period: 60 },
    });
    expect(worker.send_email[0]).toMatchObject({
      name: "WAITLIST_MAIL",
      allowed_sender_addresses: [worker.vars.WAITLIST_FROM],
    });
  },
);
