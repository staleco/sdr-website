import path from "node:path";
import { getRequestListener } from "@hono/node-server";
import { type Plugin, type ViteDevServer, isRunnableDevEnvironment } from "vite";
import { type DevVars, loadDevVars } from "./dev-vars.ts";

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
  /** Env files relative to the Vite project root, highest precedence first. */
  envFiles?: readonly string[];
  /** Why the Node runtime was selected, logged once on startup. */
  reason?: string;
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
      const loadEnv = memoize(() =>
        loadDevVars({ files, keys: options.envKeys, baseEnv: process.env }),
      );

      const env = await loadEnv();
      const missing = options.envKeys.filter((key) => (env[key] ?? "").length === 0);

      const listener = getRequestListener(
        createBffDispatcher({
          loadEnv,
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

      const reason = options.reason ? ` (${options.reason})` : "";
      server.config.logger.info(`[${options.label}] serving /api/* on Node${reason}.`);
      if (missing.length > 0) {
        server.config.logger.warn(
          `[${options.label}] ${missing.join(", ")} not found; protected routes will fail closed. Add them to apps/<app>/.dev.vars.`,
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

function memoize<T>(factory: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | undefined;
  return () => {
    cached ??= factory();
    return cached;
  };
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
