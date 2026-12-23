import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { unstable_readConfig } from "wrangler";

// Use the same source configuration and environment inheritance as Wrangler deploy.
export function readWorker(app: "marketing" | "email" | "admin" | "accounts", env?: "staging") {
  const config = resolve(import.meta.dirname, "../..", app, "wrangler.jsonc");
  return unstable_readConfig({ config, env: env ?? "" });
}

export function deploymentWorker(
  app: string | undefined,
  target: string | undefined,
  load = readWorker,
) {
  if (app !== "marketing" && app !== "email") throw new Error("Invalid deployment application");
  if (target !== "staging" && target !== "production") throw new Error("Invalid deployment target");

  const staging = target === "staging";
  const worker = load(app, staging ? "staging" : undefined);
  const suffix = staging ? "-staging" : "";
  const expected = `sdr-${app}${suffix}`;
  if (worker.name !== expected) throw new Error(`Expected Worker ${expected} in Wrangler config`);

  if (app === "email") {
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
  return worker.name;
}

if (import.meta.main) {
  const { APPLICATION, DEPLOY_TARGET, GITHUB_OUTPUT } = process.env;
  const worker = deploymentWorker(APPLICATION, DEPLOY_TARGET);
  if (!GITHUB_OUTPUT) throw new Error("Missing GitHub step output path");
  appendFileSync(GITHUB_OUTPUT, `worker=${worker}\n`);
}
