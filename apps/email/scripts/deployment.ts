import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { unstable_readConfig } from "wrangler";

// Use the same source configuration and environment inheritance as Wrangler deploy.
export function readWorker(app: "marketing" | "email" | "admin" | "accounts", env?: "staging") {
  const config = resolve(import.meta.dirname, "../..", app, "wrangler.jsonc");
  return unstable_readConfig({ config, env: env ?? "" });
}

function checkStagingAdmin(worker: ReturnType<typeof readWorker>) {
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
  const paths = worker.assets?.run_worker_first;
  const secrets = ["CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "ADMIN_USER_IDS"];
  if (
    !Array.isArray(paths) ||
    !paths.includes("/api/*") ||
    !secrets.every((key) => worker.secrets?.required?.includes(key))
  ) {
    throw new Error("Missing staging Admin API routing or required secrets");
  }
}

export function checkAuthBuild(app: string | undefined, env: NodeJS.ProcessEnv) {
  if (app !== "accounts" && app !== "admin") throw new Error("Invalid auth application");
  if (!/^pk_(test|live)_[A-Za-z0-9_-]+={0,2}$/.test(env.VITE_CLERK_PUBLISHABLE_KEY ?? "")) {
    throw new Error("Set VITE_CLERK_PUBLISHABLE_KEY to the staging Clerk publishable key");
  }
  const host = "staging.sdr.staleco.com";
  const origins =
    app === "accounts"
      ? {
          VITE_DASHBOARD_URL: `https://dashboard.${host}`,
          VITE_ADMIN_URL: `https://admin.${host}`,
          VITE_MARKETING_URL: `https://${host}`,
        }
      : { VITE_ACCOUNTS_URL: `https://accounts.${host}` };
  for (const [key, origin] of Object.entries(origins)) {
    if (env[key] !== origin) throw new Error(`Set ${key} to ${origin}`);
  }
}

function checkWaitlistDatabase(worker: ReturnType<typeof readWorker>, suffix: string) {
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
  if (app !== "marketing" && app !== "email" && app !== "accounts" && app !== "admin") {
    throw new Error("Invalid deployment application");
  }
  if (target !== "staging" && target !== "production") throw new Error("Invalid deployment target");

  const staging = target === "staging";
  const auth = app === "accounts" || app === "admin";
  if (auth && !staging) throw new Error("Accounts and Admin are staging-only");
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
  if (app === "admin") checkStagingAdmin(worker);
  if (app === "email") checkWaitlistDatabase(worker, suffix);
  return worker.name;
}

function main() {
  const { APPLICATION, DEPLOY_TARGET, GITHUB_OUTPUT } = process.env;
  if (process.argv[2] === "--check-auth") {
    if (DEPLOY_TARGET !== "staging") throw new Error("Expected staging auth build");
    return checkAuthBuild(APPLICATION, process.env);
  }
  if (process.argv[2] === "--check-admin-build") {
    if (APPLICATION !== "admin") throw new Error("Expected Admin build");
    const config = resolve(import.meta.dirname, "../../admin/dist/sdr_admin/wrangler.json");
    return deploymentWorker(APPLICATION, DEPLOY_TARGET, () => unstable_readConfig({ config }));
  }
  const worker = deploymentWorker(APPLICATION, DEPLOY_TARGET);
  if (!GITHUB_OUTPUT) throw new Error("Missing GitHub step output path");
  appendFileSync(GITHUB_OUTPUT, `worker=${worker}\n`);
}

if (import.meta.main) main();
