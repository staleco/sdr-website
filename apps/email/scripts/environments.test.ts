import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  checkAssetHeaders,
  checkAuthBuild,
  checkBundleHygiene,
  deploymentWorker,
  readWorker,
} from "./deployment";

function targets(env?: "staging") {
  return {
    admin: readWorker("admin", env),
    dashboard: readWorker("dashboard", env),
    email: readWorker("email", env),
    accounts: readWorker("accounts", env),
    marketing: readWorker("marketing", env),
  };
}

const production = targets();
const staging = targets("staging");
const stagingHost = "staging.sdr.staleco.com";
const authApps = ["accounts", "dashboard", "admin"] as const;
const authInputs = {
  VITE_CLERK_PUBLISHABLE_KEY: "pk_test_synthetic",
  VITE_MARKETING_URL: `https://${stagingHost}`,
  VITE_ADMIN_URL: `https://admin.${stagingHost}`,
  VITE_DASHBOARD_URL: `https://dashboard.${stagingHost}`,
  VITE_ACCOUNTS_URL: `https://accounts.${stagingHost}`,
};

it("selects the requested Worker and isolates production from staging", () => {
  expect(deploymentWorker("marketing", "staging")).toBe("sdr-marketing-staging");
  expect(deploymentWorker("marketing", "production")).toBe("sdr-marketing");
  expect(deploymentWorker("email", "staging")).toBe("sdr-email-staging");
  expect(() => deploymentWorker("email", "production", () => staging.email)).toThrow(
    "Expected Worker sdr-email",
  );
});

it.each(authApps)("allows only unrouted staging builds of %s", (app) => {
  expect(deploymentWorker(app, "staging")).toBe(`sdr-${app}-staging`);
  expect(() => deploymentWorker(app, "production")).toThrow("staging-only");
  expect(() => deploymentWorker(app, "staging", () => production[app])).toThrow("Expected Worker");
  const exposure = [{ workers_dev: true }, { preview_urls: true }, { routes: ["example.test/*"] }];
  for (const override of exposure) {
    expect(() =>
      deploymentWorker(app, "staging", () => ({ ...staging[app], ...override })),
    ).toThrow("public routes");
  }
});

it.each(["admin", "dashboard"] as const)("requires the issuer and own origin on %s", (app) => {
  const worker = staging[app];
  const required = worker.secrets?.required ?? [];
  const origin = app === "admin" ? "ADMIN_ORIGIN" : "DASHBOARD_ORIGIN";
  for (const missing of ["CLERK_ISSUER", origin]) {
    const secrets = { required: required.filter((key) => key !== missing) };
    expect(() => deploymentWorker(app, "staging", () => ({ ...worker, secrets }))).toThrow(
      "required secrets",
    );
  }
});

it("rejects a staging Admin build wired to production or missing its API protections", () => {
  const check = (override: Partial<typeof staging.admin>) =>
    deploymentWorker("admin", "staging", () => ({ ...staging.admin, ...override }));
  expect(() => check({ services: production.admin.services })).toThrow("WAITLIST_ADMIN");
  expect(() =>
    check({
      services: [
        {
          binding: "WAITLIST_ADMIN",
          service: "sdr-email-staging",
          entrypoint: "WaitlistAdmin",
          environment: "staging",
        },
      ],
    }),
  ).toThrow("WAITLIST_ADMIN");
  expect(() =>
    check({
      services: [
        { binding: "WAITLIST_ADMIN", service: "sdr-email-staging", entrypoint: "WaitlistAdmin" },
        { binding: "SDR_API", service: "sdr" },
      ],
    }),
  ).toThrow("WAITLIST_ADMIN");
  expect(() => check({ services: [] })).toThrow("WAITLIST_ADMIN");
  expect(() => check({ services: undefined })).toThrow("WAITLIST_ADMIN");
  expect(() => check({ assets: staging.accounts.assets })).toThrow("API routing");
  expect(() => check({ secrets: staging.email.secrets })).toThrow("required secrets");
});

function checkDashboard(override: Partial<typeof staging.dashboard>) {
  return deploymentWorker("dashboard", "staging", () => ({ ...staging.dashboard, ...override }));
}

it("isolates the Dashboard sign-in fallback from admin, waitlist and SDR resources", () => {
  expect(staging.dashboard.keep_vars).toBe(true);
  expect(staging.dashboard.secrets?.required).toEqual([
    "CLERK_SECRET_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "CLERK_ISSUER",
    "DASHBOARD_ORIGIN",
  ]);
  const services = [{ binding: "SDR_API", service: "sdr" }];
  expect(() => checkDashboard({ services })).toThrow("Service Bindings");
  expect(() => checkDashboard({ services: staging.admin.services })).toThrow("Service Bindings");
  expect(() => checkDashboard({ d1_databases: staging.email.d1_databases })).toThrow("D1 access");
});

it("rejects a Dashboard build with missing protections or request logging", () => {
  expect(() => checkDashboard({ main: undefined })).toThrow("API routing");
  expect(() => checkDashboard({ assets: staging.accounts.assets })).toThrow("API routing");
  const secrets = { required: ["CLERK_SECRET_KEY"] };
  expect(() => checkDashboard({ secrets })).toThrow("required secrets");
  const telemetry = staging.dashboard.observability;
  for (const override of [
    { redact_query_string: false },
    { logs: { enabled: false, invocation_logs: true } },
    { traces: { enabled: true } },
  ]) {
    const observability = { ...telemetry, ...override };
    expect(() => checkDashboard({ observability })).toThrow("request logging");
  }
});

it.each(authApps)("requires a public Clerk key for %s", (app) => {
  expect(() => checkAuthBuild(app, authInputs)).not.toThrow();
  for (const key of [undefined, "", "sk_test_synthetic"]) {
    expect(() => checkAuthBuild(app, { ...authInputs, VITE_CLERK_PUBLISHABLE_KEY: key })).toThrow(
      "VITE_CLERK_PUBLISHABLE_KEY",
    );
  }
});

it.each([
  ["accounts", "VITE_DASHBOARD_URL"],
  ["accounts", "VITE_ADMIN_URL"],
  ["accounts", "VITE_MARKETING_URL"],
  ["dashboard", "VITE_ACCOUNTS_URL"],
  ["dashboard", "VITE_MARKETING_URL"],
  ["admin", "VITE_ACCOUNTS_URL"],
] as const)("checks the exact staging origin for %s %s", (app, key) => {
  for (const value of [
    undefined,
    "https://sdr.staleco.com",
    `${authInputs[key]}/`,
    authInputs[key].replace("https://", "http://"),
    `https://${stagingHost}.example`,
  ]) {
    expect(() => checkAuthBuild(app, { ...authInputs, [key]: value })).toThrow(key);
  }
});

it("requires the staging waitlist database without accepting production or placeholder IDs", () => {
  const checkStagingEmail = (id: string, name = "sdr-waitlist-staging") =>
    deploymentWorker("email", "staging", () => ({
      ...staging.email,
      d1_databases: [{ binding: "WAITLIST_DB", database_name: name, database_id: id }],
    }));
  expect(() => checkStagingEmail("00000000-0000-0000-0000-000000000000")).toThrow("D1 database");
  expect(() => checkStagingEmail("76f01496-92d6-42e4-b238-359cfa239f54", "sdr-waitlist")).toThrow(
    "sdr-waitlist-staging D1 database",
  );
  expect(checkStagingEmail("76f01496-92d6-42e4-b238-359cfa239f54")).toBe("sdr-email-staging");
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
});

it.each([production.email, staging.email])(
  "restricts the sender without pinning or filtering recipients on $name",
  (worker) => {
    expect(worker.send_email).toEqual([
      { name: "EMAIL", allowed_sender_addresses: [worker.vars.EMAIL_FROM] },
    ]);
  },
);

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
      expect.arrayContaining([
        "CLERK_SECRET_KEY",
        "CLERK_PUBLISHABLE_KEY",
        "CLERK_ISSUER",
        "ADMIN_ORIGIN",
        "ADMIN_USER_IDS",
      ]),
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
  },
);

it("validates built static asset security headers and rejects dev or incomplete CSP rules", () => {
  const validClerk = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self' https://clerk.staging.sdr.staleco.com https://challenges.cloudflare.com https://*.protect.clerk.com; connect-src 'self' https://clerk.staging.sdr.staleco.com https://*.protect.clerk.com:*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
  ].join("\n");
  const missingFapi = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com https://*.protect.clerk.com; connect-src 'self' https://*.protect.clerk.com:*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
  ].join("\n");
  const validMarketing = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self'",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
    "/verify",
    "  ! Referrer-Policy",
    "  Referrer-Policy: no-referrer",
    "",
    "/verify/*",
    "  ! Referrer-Policy",
    "  Referrer-Policy: no-referrer",
    "",
    "/unsubscribe",
    "  ! Referrer-Policy",
    "  Referrer-Policy: no-referrer",
    "",
    "/unsubscribe/*",
    "  ! Referrer-Policy",
    "  Referrer-Policy: no-referrer",
  ].join("\n");

  expect(() => checkAssetHeaders(validClerk, "dashboard")).not.toThrow();
  expect(() => checkAssetHeaders(validClerk, "admin")).not.toThrow();
  expect(() => checkAssetHeaders(validClerk, "accounts")).not.toThrow();
  expect(() => checkAssetHeaders(validMarketing, "marketing")).not.toThrow();
  expect(() => checkAssetHeaders(missingFapi, "dashboard")).toThrow("Clerk FAPI origin");
  expect(() => checkAssetHeaders(validClerk, "marketing")).toThrow("no-referrer rule");
  expect(() => checkAssetHeaders("/*\n  X-Frame-Options: DENY\n")).toThrow("required security");
  expect(() => checkAssetHeaders(`${validClerk} 'unsafe-eval'`, "dashboard")).toThrow(
    "disallowed development",
  );
  expect(() => checkAssetHeaders(`${validClerk} https://foo.clerk.accounts.dev`, "admin")).toThrow(
    "disallowed development",
  );
});

it("audits built client bundles for headers, asset completeness, and secret/internal leaks", () => {
  const validClerk = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self' https://clerk.staging.example https://challenges.cloudflare.com https://*.protect.clerk.com; connect-src 'self' https://clerk.staging.example https://*.protect.clerk.com:*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
  ].join("\n");

  const dir = mkdtempSync(join(tmpdir(), "sdr-bundle-audit-"));
  try {
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "_headers"), validClerk);
    writeFileSync(join(dir, "index.html"), "<!doctype html><div id='root'></div>");
    writeFileSync(join(dir, "assets", "app.js"), "console.log('clean');");
    expect(() => checkBundleHygiene(dir, "dashboard")).not.toThrow();

    writeFileSync(join(dir, "assets", "app.js"), "const k = 'CLERK_SECRET_KEY';");
    expect(() => checkBundleHygiene(dir, "dashboard")).toThrow("CLERK_SECRET_KEY");

    writeFileSync(join(dir, "assets", "app.js"), "const u = 'https://sdr-api.internal/internal';");
    expect(() => checkBundleHygiene(dir, "admin")).toThrow("sdr-api.internal");

    writeFileSync(join(dir, "assets", "app.js"), "const c = 'https://x.clerk.accounts.dev';");
    expect(() => checkBundleHygiene(dir, "accounts")).toThrow("clerk.accounts.dev");

    rmSync(join(dir, "assets", "app.js"));
    expect(() => checkBundleHygiene(dir, "dashboard")).toThrow("missing expected HTML or JS");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
