import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { extname, relative, resolve } from "node:path";
import { unstable_readConfig } from "wrangler";

const DISALLOWED_CLIENT_MARKERS = [
  "CLERK_SECRET_KEY",
  "ADMIN_USER_IDS",
  "ANALYTICS_ID_SECRET",
  "TURNSTILE_SECRET_KEY",
  "sdr-api.internal",
  "clerk.accounts.dev",
] as const;

const SCANNED_ASSET_EXTENSIONS = new Set([".js", ".mjs", ".html", ".css"]);

type AuthApp = "accounts" | "dashboard" | "admin";
type WorkerConfig = ReturnType<typeof readWorker>;

function isAuthApp(app: string | undefined): app is AuthApp {
  return app === "accounts" || app === "dashboard" || app === "admin";
}

// Use the same source configuration and environment inheritance as Wrangler deploy.
export function readWorker(app: "marketing" | "email" | AuthApp, env?: "staging") {
  const config = resolve(import.meta.dirname, "../..", app, "wrangler.jsonc");
  return unstable_readConfig({ config, env: env ?? "" });
}

function checkAdminBinding(worker: WorkerConfig) {
  const binding = worker.services?.[0];
  if (
    worker.services?.length !== 1 ||
    binding?.binding !== "WAITLIST_ADMIN" ||
    binding.service !== "sdr-email-staging" ||
    binding.environment !== undefined ||
    binding.entrypoint !== "WaitlistAdmin"
  ) {
    throw new Error("Expected WAITLIST_ADMIN to target WaitlistAdmin on sdr-email-staging");
  }
}

function checkStagingBff(app: "dashboard" | "admin", worker: WorkerConfig) {
  const paths = worker.assets?.run_worker_first;
  const secrets = [
    "CLERK_SECRET_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "CLERK_ISSUER",
    app === "admin" ? "ADMIN_ORIGIN" : "DASHBOARD_ORIGIN",
  ];
  if (app === "admin") {
    checkAdminBinding(worker);
    secrets.push("ADMIN_USER_IDS");
  } else if (worker.services?.length || worker.d1_databases.length) {
    throw new Error("Staging Dashboard must not have Service Bindings or D1 access");
  }
  if (
    !worker.main ||
    worker.assets?.not_found_handling !== "single-page-application" ||
    !Array.isArray(paths) ||
    paths.length !== 1 ||
    paths[0] !== "/api/*" ||
    !secrets.every((key) => worker.secrets?.required?.includes(key))
  ) {
    throw new Error(`Missing staging ${app} API routing or required secrets`);
  }
  const telemetry = worker.observability;
  if (
    telemetry?.enabled !== false ||
    telemetry.redact_query_string !== true ||
    telemetry.logs?.enabled !== false ||
    telemetry.logs.invocation_logs !== false ||
    telemetry.traces?.enabled !== false
  ) {
    throw new Error(`Staging ${app} must disable request logging and tracing and redact queries`);
  }
}

export function checkAuthBuild(app: string | undefined, env: NodeJS.ProcessEnv) {
  if (!isAuthApp(app)) throw new Error("Invalid auth application");
  if (!/^pk_(test|live)_[A-Za-z0-9_-]+={0,2}$/.test(env.VITE_CLERK_PUBLISHABLE_KEY ?? "")) {
    throw new Error("Set VITE_CLERK_PUBLISHABLE_KEY to the staging Clerk publishable key");
  }
  const host = "staging.sdr.staleco.com";
  const accounts = `https://accounts.${host}`;
  const marketing = `https://${host}`;
  const origins = {
    accounts: {
      VITE_DASHBOARD_URL: `https://dashboard.${host}`,
      VITE_ADMIN_URL: `https://admin.${host}`,
      VITE_MARKETING_URL: marketing,
    },
    dashboard: { VITE_ACCOUNTS_URL: accounts, VITE_MARKETING_URL: marketing },
    admin: { VITE_ACCOUNTS_URL: accounts },
  };
  for (const [key, origin] of Object.entries(origins[app])) {
    if (env[key] !== origin) throw new Error(`Set ${key} to ${origin}`);
  }
}

function checkWaitlistDatabase(worker: WorkerConfig, suffix: string) {
  const database = `sdr-waitlist${suffix}`;
  const db = worker.d1_databases.find((binding) => binding.binding === "WAITLIST_DB");
  if (
    db?.database_name !== database ||
    !db.database_id ||
    db.database_id === "00000000-0000-0000-0000-000000000000"
  ) {
    throw new Error(`Provision and configure the ${database} D1 database before deployment`);
  }
}

export function deploymentWorker(
  app: string | undefined,
  target: string | undefined,
  load = readWorker,
) {
  const auth = isAuthApp(app);
  if (app !== "marketing" && app !== "email" && !auth) {
    throw new Error("Invalid deployment application");
  }
  if (target !== "staging" && target !== "production") throw new Error("Invalid deployment target");

  const staging = target === "staging";
  if (auth && !staging) throw new Error("Accounts, Dashboard and Admin are staging-only");
  const worker = load(app, staging ? "staging" : undefined);
  const suffix = staging ? "-staging" : "";
  const expected = `sdr-${app}${suffix}`;
  if (worker.name !== expected) throw new Error(`Expected Worker ${expected} in Wrangler config`);

  if (
    auth &&
    (worker.workers_dev !== false ||
      worker.preview_urls !== false ||
      worker.route ||
      worker.routes?.length)
  ) {
    throw new Error("Staging auth Workers must not publish public routes or preview URLs");
  }
  if (app === "admin" || app === "dashboard") checkStagingBff(app, worker);
  if (app === "email") checkWaitlistDatabase(worker, suffix);
  return worker.name;
}

export function checkAssetHeaders(contents: string, app?: "marketing" | AuthApp) {
  if (
    !contents.includes("Content-Security-Policy:") ||
    !contents.includes("X-Content-Type-Options: nosniff") ||
    !contents.includes("X-Frame-Options: DENY") ||
    !contents.includes("Referrer-Policy:")
  ) {
    throw new Error("Built _headers is missing required security headers");
  }
  if (contents.includes("unsafe-eval") || contents.includes("clerk.accounts.dev")) {
    throw new Error("Built _headers contains disallowed development CSP directives");
  }
  if (app === "accounts" || app === "dashboard" || app === "admin") {
    const fapiMatch =
      /script-src 'self' (https:\/\/[a-z0-9.-]+) https:\/\/challenges\.cloudflare\.com/.exec(
        contents,
      );
    const fapiOrigin = fapiMatch?.[1];
    if (!fapiOrigin || !contents.includes(`connect-src 'self' ${fapiOrigin} `)) {
      throw new Error(`Built ${app} _headers is missing an explicit Clerk FAPI origin in CSP`);
    }
  }
  if (app === "marketing") {
    for (const route of ["/verify", "/verify/*", "/unsubscribe", "/unsubscribe/*"]) {
      if (!contents.includes(`${route}\n  ! Referrer-Policy\n  Referrer-Policy: no-referrer`)) {
        throw new Error(`Built marketing _headers is missing no-referrer rule for ${route}`);
      }
    }
  }
}

function listAssetFiles(rootDir: string, currentDir = rootDir): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = resolve(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listAssetFiles(rootDir, fullPath));
    } else if (entry.isFile() && SCANNED_ASSET_EXTENSIONS.has(extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

export function checkBundleHygiene(distDir: string, app: "marketing" | AuthApp) {
  const headersPath = resolve(distDir, "_headers");
  checkAssetHeaders(readFileSync(headersPath, "utf8"), app);
  const files = listAssetFiles(distDir);
  const hasHtml = files.some((file) => extname(file) === ".html");
  const hasJs = files.some((file) => extname(file) === ".js" || extname(file) === ".mjs");
  if (!hasHtml || !hasJs) {
    throw new Error(`Built ${app} client directory is missing expected HTML or JS assets`);
  }
  for (const file of files) {
    const contents = readFileSync(file, "utf8");
    for (const marker of DISALLOWED_CLIENT_MARKERS) {
      if (contents.includes(marker)) {
        throw new Error(
          `Built ${app} client asset ${relative(distDir, file)} contains disallowed marker ${marker}`,
        );
      }
    }
  }
}

function main() {
  const { APPLICATION, DEPLOY_TARGET, GITHUB_OUTPUT } = process.env;
  if (process.argv[2] === "--check-hardening") {
    const bundles: readonly ["marketing" | AuthApp, string][] = [
      ["marketing", "../../marketing/dist"],
      ["accounts", "../../accounts/dist"],
      ["dashboard", "../../dashboard/dist/client"],
      ["admin", "../../admin/dist/client"],
    ];
    for (const [app, relativeDir] of bundles) {
      checkBundleHygiene(resolve(import.meta.dirname, relativeDir), app);
    }
    return;
  }
  if (process.argv[2] === "--check-auth") {
    if (DEPLOY_TARGET !== "staging") throw new Error("Expected staging auth build");
    return checkAuthBuild(APPLICATION, process.env);
  }
  if (process.argv[2] === "--check-static-headers") {
    if (APPLICATION !== "marketing" && APPLICATION !== "accounts") {
      throw new Error("Expected static SPA build");
    }
    const headersPath = resolve(import.meta.dirname, `../../${APPLICATION}/dist/_headers`);
    return checkAssetHeaders(readFileSync(headersPath, "utf8"), APPLICATION);
  }
  if (process.argv[2] === "--check-bff-build") {
    if (APPLICATION !== "admin" && APPLICATION !== "dashboard") {
      throw new Error("Expected BFF build");
    }
    const headersPath = resolve(import.meta.dirname, `../../${APPLICATION}/dist/client/_headers`);
    checkAssetHeaders(readFileSync(headersPath, "utf8"), APPLICATION);
    const config = resolve(
      import.meta.dirname,
      `../../${APPLICATION}/dist/sdr_${APPLICATION}/wrangler.json`,
    );
    return deploymentWorker(APPLICATION, DEPLOY_TARGET, () =>
      unstable_readConfig({ config, env: "" }),
    );
  }
  const worker = deploymentWorker(APPLICATION, DEPLOY_TARGET);
  if (!GITHUB_OUTPUT) throw new Error("Missing GitHub step output path");
  appendFileSync(GITHUB_OUTPUT, `worker=${worker}\n`);
}

if (import.meta.main) main();
