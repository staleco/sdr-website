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

const workers = {
  admin: readWorker("admin"),
  dashboard: readWorker("dashboard"),
  email: readWorker("email"),
  accounts: readWorker("accounts"),
  marketing: readWorker("marketing"),
};

const prodHost = "sdr.staleco.com";
const authApps = ["accounts", "dashboard", "admin"] as const;
const authInputs = {
  VITE_CLERK_PUBLISHABLE_KEY: "pk_test_synthetic",
  VITE_MARKETING_URL: `https://${prodHost}`,
  VITE_ADMIN_URL: `https://admin.${prodHost}`,
  VITE_DASHBOARD_URL: `https://dashboard.${prodHost}`,
  VITE_ACCOUNTS_URL: `https://accounts.${prodHost}`,
};

it("selects the requested Worker and rejects unexpected Worker names or preview URLs", () => {
  expect(deploymentWorker("marketing")).toBe("sdr-marketing");
  expect(deploymentWorker("accounts")).toBe("sdr-accounts");
  expect(deploymentWorker("dashboard")).toBe("sdr-dashboard");
  expect(deploymentWorker("admin")).toBe("sdr-admin");
  expect(() => deploymentWorker("marketing", () => workers.accounts)).toThrow(
    "Expected Worker sdr-marketing",
  );
  for (const app of ["marketing", ...authApps] as const) {
    for (const override of [{ workers_dev: true }, { preview_urls: true }]) {
      expect(() => deploymentWorker(app, () => ({ ...workers[app], ...override }))).toThrow(
        "workers.dev and preview URLs",
      );
    }
  }
});

it.each(["admin", "dashboard"] as const)("requires the issuer and own origin on %s", (app) => {
  const worker = workers[app];
  const required = worker.secrets?.required ?? [];
  const origin = app === "admin" ? "ADMIN_ORIGIN" : "DASHBOARD_ORIGIN";
  for (const missing of ["CLERK_ISSUER", origin]) {
    const secrets = { required: required.filter((key) => key !== missing) };
    expect(() => deploymentWorker(app, () => ({ ...worker, secrets }))).toThrow("required secrets");
  }
});

it("rejects an Admin build missing its Email binding or API protections", () => {
  const check = (override: Partial<typeof workers.admin>) =>
    deploymentWorker("admin", () => ({ ...workers.admin, ...override }));
  expect(() =>
    check({
      services: [
        {
          binding: "WAITLIST_ADMIN",
          service: "sdr-email",
          entrypoint: "WaitlistAdmin",
          environment: "production",
        },
      ],
    }),
  ).toThrow("WAITLIST_ADMIN");
  expect(() =>
    check({
      services: [
        { binding: "WAITLIST_ADMIN", service: "sdr-email", entrypoint: "WaitlistAdmin" },
        { binding: "SDR_API", service: "sdr" },
      ],
    }),
  ).toThrow("WAITLIST_ADMIN");
  expect(() => check({ services: [] })).toThrow("WAITLIST_ADMIN");
  expect(() => check({ services: undefined })).toThrow("WAITLIST_ADMIN");
  expect(() => check({ assets: workers.accounts.assets })).toThrow("API routing");
  expect(() => check({ secrets: workers.email.secrets })).toThrow("required secrets");
});

function checkDashboard(override: Partial<typeof workers.dashboard>) {
  return deploymentWorker("dashboard", () => ({ ...workers.dashboard, ...override }));
}

it("isolates Dashboard from unexpected bindings and enforces required secrets", () => {
  expect(workers.dashboard.keep_vars).toBe(true);
  expect(workers.dashboard.secrets?.required).toEqual([
    "CLERK_SECRET_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "CLERK_ISSUER",
    "DASHBOARD_ORIGIN",
  ]);
  expect(() => checkDashboard({ services: workers.admin.services })).toThrow("Service Bindings");
  expect(() => checkDashboard({ d1_databases: workers.email.d1_databases })).toThrow("D1");
  expect(() => checkDashboard({ assets: workers.accounts.assets })).toThrow("API routing");
  expect(() => checkDashboard({ secrets: workers.email.secrets })).toThrow("required secrets");
  expect(() =>
    checkDashboard({ observability: { ...workers.dashboard.observability, enabled: true } }),
  ).toThrow("request logging");
});

it.each(authApps)("requires a public Clerk key for %s", (app) => {
  expect(() => checkAuthBuild(app, authInputs)).not.toThrow();
  for (const key of [undefined, "", "sk_test_secret", "pk_test_bad space"]) {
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
] as const)("checks the exact production origin for %s %s", (app, variable) => {
  expect(() => checkAuthBuild(app, { ...authInputs, [variable]: "https://other.example" })).toThrow(
    variable,
  );
  expect(() =>
    checkAuthBuild(app, { ...authInputs, [variable]: `${authInputs[variable]}/` }),
  ).toThrow(variable);
});

it("blocks Email deployment while WAITLIST_DB has the placeholder database ID", () => {
  expect(() => deploymentWorker("email")).toThrow("sdr-waitlist");
  const provisioned = {
    ...workers.email,
    d1_databases: [
      {
        binding: "WAITLIST_DB",
        database_name: "sdr-waitlist",
        database_id: "11111111-2222-3333-4444-555555555555",
        migrations_dir: "migrations",
      },
    ],
  };
  expect(deploymentWorker("email", () => provisioned)).toBe("sdr-email");
  expect(() => deploymentWorker("email", () => ({ ...provisioned, d1_databases: [] }))).toThrow(
    "sdr-waitlist",
  );
});

it("rejects missing or unsupported selections", () => {
  for (const app of [undefined, "", "staging", "docs"]) {
    expect(() => deploymentWorker(app)).toThrow("Invalid deployment application");
  }
});

it("preserves dashboard-managed Waitlist variables and restricts the sender on sdr-email", () => {
  expect(workers.email.keep_vars).toBe(true);
  expect(workers.email.vars).toEqual({ EMAIL_FROM: "no-reply@sdr.staleco.com" });
  expect(workers.email.send_email).toEqual([
    { name: "EMAIL", allowed_sender_addresses: ["no-reply@sdr.staleco.com"] },
  ]);
  expect(workers.email.secrets?.required).toEqual(["TURNSTILE_SECRET"]);
  expect(workers.email.triggers?.crons).toEqual(["* * * * *"]);
  expect(workers.email.d1_databases[0]).toMatchObject({
    binding: "WAITLIST_DB",
    database_name: "sdr-waitlist",
    migrations_dir: "migrations",
  });
  expect(workers.email.ratelimits[0]).toMatchObject({
    name: "SIGNUP_LIMIT",
    namespace_id: "10010",
    simple: { limit: 10, period: 60 },
  });
});

it("validates built static asset security headers and rejects dev or incomplete CSP rules", () => {
  const validClerk = [
    "/*",
    "  Content-Security-Policy: default-src 'self'; script-src 'self' https://clerk.sdr.staleco.com https://challenges.cloudflare.com https://*.protect.clerk.com; connect-src 'self' https://clerk.sdr.staleco.com https://*.protect.clerk.com:*",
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
    "  Content-Security-Policy: default-src 'self'; script-src 'self' https://clerk.sdr.example https://challenges.cloudflare.com https://*.protect.clerk.com; connect-src 'self' https://clerk.sdr.example https://*.protect.clerk.com:*",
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
