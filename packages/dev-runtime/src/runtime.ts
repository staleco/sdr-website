import os from "node:os";
import { type HostPlatform, isWorkerdSupported } from "./macos.ts";

export type DevRuntime = "workerd" | "node";

export interface DevRuntimeSelection {
  runtime: DevRuntime;
  reason: string;
}

const REQUESTED_RUNTIMES: readonly DevRuntime[] = ["workerd", "node"];

export interface PickDevRuntimeOptions {
  host?: HostPlatform;
  requested?: string;
}

function readHost(): HostPlatform {
  return { platform: process.platform, release: os.release() };
}

/**
 * Chooses the dev BFF runtime. An explicit `SDR_DEV_RUNTIME` always wins; otherwise the runtime
 * follows host support so the documented `pnpm dev` command keeps working everywhere.
 */
export function pickDevRuntime(options: PickDevRuntimeOptions = {}): DevRuntimeSelection {
  const requested = options.requested ?? process.env.SDR_DEV_RUNTIME;

  if (requested !== undefined && requested.trim().length > 0) {
    const normalized = requested.trim().toLowerCase();
    if (!REQUESTED_RUNTIMES.includes(normalized as DevRuntime)) {
      throw new Error(
        `Invalid SDR_DEV_RUNTIME "${requested}". Expected one of: ${REQUESTED_RUNTIMES.join(", ")}.`,
      );
    }
    return {
      runtime: normalized as DevRuntime,
      reason: `SDR_DEV_RUNTIME="${requested}"`,
    };
  }

  const host = options.host ?? readHost();
  if (isWorkerdSupported(host)) {
    return { runtime: "workerd", reason: "workerd is supported on this host" };
  }
  return {
    runtime: "node",
    reason: `workerd requires macOS 13.5+ and this host reports ${host.platform} ${host.release}`,
  };
}
