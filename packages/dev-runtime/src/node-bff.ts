import path from "node:path";
import { getRequestListener } from "@hono/node-server";
import { type Plugin, type ViteDevServer, isRunnableDevEnvironment } from "vite";
import { type DevVars, createEnvLoader } from "./dev-vars.ts";

export interface BffTarget {
  fetch(request: Request, env: DevVars): Response | Promise<Response>;
}

export interface BffDispatcherOptions {
  loadTarget: () => Promise<BffTarget>;
  loadEnv: () => Promise<DevVars>;
}

/** Matches `/api` and `/api/*` only, leaving Vite's asset and SPA routes untouched. */
export function isApiRequest(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export function requestPathname(url: string | undefined): string {
  const target = url ?? "/";
  const queryStart = target.indexOf("?");
  return queryStart === -1 ? target : target.slice(0, queryStart);
}

/**
 * Adapts the deployed Worker entry point to a plain fetch handler so the BFF can be exercised on
 * Node. Failures surface as JSON instead of killing the dev server.
 */
export function createBffDispatcher(
  options: BffDispatcherOptions,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const [target, env] = await Promise.all([options.loadTarget(), options.loadEnv()]);
      return await target.fetch(request, env);
    } catch (error) {
      return Response.json(
        { error: { code: "dev_bff_failed", message: describeError(error) } },
        { status: 500 },
      );
    }
  };
}

export interface NodeBffOptions {
  /** Log prefix, for example `sdr-dashboard-bff`. */
  label: string;
  /** Worker entry module relative to the Vite project root. */
  entry: string;
  /** Environment keys the Worker would receive as bindings and secrets. */
  envKeys: readonly string[];
  /** Subset of `envKeys` whose absence breaks protected routes. Defaults to all `envKeys`. */
  requiredEnvKeys?: readonly string[];
  /** Env files relative to the Vite project root, highest precedence first. */
  envFiles?: readonly string[];
  /** Why the Node runtime was selected, logged once on startup. */
  reason?: string;
}

export interface MissingEnvKeys {
  required: readonly string[];
  optional: readonly string[];
}

export function partitionMissingEnvKeys(
  env: DevVars,
  envKeys: readonly string[],
  requiredEnvKeys: readonly string[] = envKeys,
): MissingEnvKeys {
  const missing = envKeys.filter((key) => (env[key] ?? "").length === 0);
  const required = missing.filter((key) => requiredEnvKeys.includes(key));
  const optional = missing.filter((key) => !requiredEnvKeys.includes(key));
  return { required, optional };
}

const DEFAULT_ENV_FILES: readonly string[] = [".dev.vars", ".env.local", "../../.env.local"];

export function nodeBff(options: NodeBffOptions): Plugin {
  return {
    name: "sdr:node-bff",
    apply: "serve",
    async configureServer(server) {
      const root = server.config.root;
      // Highest precedence first: process env, then app `.dev.vars`, app `.env.local`, repo root.
      const files = (options.envFiles ?? DEFAULT_ENV_FILES).map((file) => path.resolve(root, file));
      const envLoader = createEnvLoader({
        files,
        keys: options.envKeys,
        baseEnv: process.env,
      });

      const env = await envLoader.load();
      const missing = partitionMissingEnvKeys(env, options.envKeys, options.requiredEnvKeys);

      const listener = getRequestListener(
        createBffDispatcher({
          loadEnv: envLoader.load,
          loadTarget: () => loadBffTarget(server, path.resolve(root, options.entry)),
        }),
      );

      server.middlewares.use((req, res, next) => {
        if (!isApiRequest(requestPathname(req.url))) {
          next();
          return;
        }
        listener(req, res);
      });

      // Editing env files invalidates the cached environment for the next request. Root `.env.local`
      // also triggers a full Vite restart because it lives in `envDir`.
      const watchedFiles = new Set(files);
      const reloadEnv = (file: string) => {
        if (!watchedFiles.has(path.resolve(root, file))) {
          return;
        }
        envLoader.invalidate();
        server.config.logger.info(
          `[${options.label}] env reloaded from ${path.relative(root, file)}.`,
        );
      };
      server.watcher.add(files);
      server.watcher.on("change", reloadEnv);
      server.watcher.on("add", reloadEnv);
      server.watcher.on("unlink", reloadEnv);

      const reason = options.reason ? ` (${options.reason})` : "";
      server.config.logger.info(`[${options.label}] serving /api/* on Node${reason}.`);
      if (missing.required.length > 0) {
        server.config.logger.warn(
          `[${options.label}] ${missing.required.join(", ")} not set; protected routes will fail closed. Add them to apps/<app>/.dev.vars.`,
        );
      }
      if (missing.optional.length > 0) {
        server.config.logger.info(
          `[${options.label}] optional ${missing.optional.join(", ")} not set.`,
        );
      }
    },
  };
}

async function loadBffTarget(server: ViteDevServer, entry: string): Promise<BffTarget> {
  const environment = server.environments.ssr;
  const namespace = isRunnableDevEnvironment(environment)
    ? await environment.runner.import(entry)
    : await server.ssrLoadModule(entry);
  const target = (namespace as { default?: BffTarget }).default;
  if (!target || typeof target.fetch !== "function") {
    throw new Error(`Dev BFF entry ${entry} does not export a default fetch handler.`);
  }
  return target;
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
