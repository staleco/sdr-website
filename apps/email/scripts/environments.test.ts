import { expect, it } from "vitest";
import { deploymentWorker, readWorker } from "./deployment";

function targets(env?: "staging") {
  return {
    admin: readWorker("admin", env),
    email: readWorker("email", env),
    accounts: readWorker("accounts", env),
    marketing: readWorker("marketing", env),
  };
}

const production = targets();
const staging = targets("staging");
const stagingHost = "staging.sdr.staleco.com";

it("selects the requested Worker and isolates production from staging", () => {
  expect(deploymentWorker("marketing", "staging")).toBe("sdr-marketing-staging");
  expect(deploymentWorker("marketing", "production")).toBe("sdr-marketing");
  expect(deploymentWorker("email", "staging")).toBe("sdr-email-staging");
  expect(() => deploymentWorker("email", "production", () => staging.email)).toThrow(
    "Expected Worker sdr-email",
  );
});

it("requires the waitlist database, independently of the Email Worker name", () => {
  const publish = (id: string, name = "sdr-waitlist") =>
    deploymentWorker("email", "production", () => ({
      ...production.email,
      d1_databases: [{ binding: "WAITLIST_DB", database_name: name, database_id: id }],
    }));
  expect(() => publish("00000000-0000-0000-0000-000000000000")).toThrow("D1 database");
  const id = "11111111-1111-4111-8111-111111111111";
  expect(() => publish(id, "sdr-email")).toThrow("sdr-waitlist D1 database");
  expect(() => publish(id, "sdr-waitlist-staging")).toThrow("sdr-waitlist D1 database");
  expect(publish(id)).toBe("sdr-email");
});

it("rejects missing or unsupported selections instead of falling back to production", () => {
  expect(() => deploymentWorker(undefined, "staging")).toThrow("application");
  expect(() => deploymentWorker("waitlist", "staging")).toThrow("application");
  expect(() => deploymentWorker("../admin", "production")).toThrow("application");
  expect(() => deploymentWorker("marketing", undefined)).toThrow("target");
  expect(() => deploymentWorker("marketing", "prod")).toThrow("target");
});

it("assigns the staging custom domain only to the staging marketing Worker", () => {
  expect(staging.marketing.name).toBe("sdr-marketing-staging");
  expect(staging.marketing.routes).toEqual([{ pattern: stagingHost, custom_domain: true }]);
  for (const worker of [...Object.values(production), ...Object.values(staging)]) {
    expect(worker.route).toBeUndefined();
    if (worker !== staging.marketing) expect(worker.routes ?? []).toEqual([]);
  }
});

it("preserves dashboard-managed Waitlist variables across deployments", () => {
  for (const worker of [staging.email, production.email]) {
    expect(worker.keep_vars).toBe(true);
    expect(worker.vars).toEqual({ EMAIL_FROM: "no-reply@sdr.staleco.com" });
  }
});

it("targets only the provisioned waitlist database for staging migrations", () => {
  // Wrangler uses the configured UUID even if a different database has the expected name.
  expect(staging.email.d1_databases).toMatchObject([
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
  const live = production.email;
  const test = staging.email;
  expect(live.name).toBe("sdr-email");
  expect(live.d1_databases[0]?.database_name).toBe("sdr-waitlist");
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
    const { admin, email, accounts, marketing } = target;
    expect(admin.d1_databases).toEqual([]);
    expect(admin.services).toEqual([
      expect.objectContaining({
        binding: "WAITLIST_ADMIN",
        service: email.name,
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

it.each([production.email, staging.email])(
  "declares the bindings for verification, cleanup and delivery (case %#)",
  (worker) => {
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
      name: "EMAIL",
      allowed_sender_addresses: [worker.vars.EMAIL_FROM],
    });
  },
);
