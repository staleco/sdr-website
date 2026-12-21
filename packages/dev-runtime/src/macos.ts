/**
 * The `workerd` binary bundled with `miniflare` is linked against the macOS 13.5+ libc++, so it
 * fails to load on older releases. This mirrors the version gate applied by `miniflare` so local
 * dev can fall back to Node instead of crashing the dev server.
 */
export const MINIMUM_MACOS_VERSION = "13.5.0";

const MINIMUM_MACOS_PARTS = [13, 5, 0] as const;

export interface HostPlatform {
  platform: string;
  release: string;
}

type VersionParts = readonly [number, number, number];

function parseVersion(value: string): VersionParts | null {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(value);
  if (!match) {
    return null;
  }
  const [, rawMajor, rawMinor, rawPatch] = match;
  if (!rawMajor || !rawMinor || !rawPatch) {
    return null;
  }
  return [
    Number.parseInt(rawMajor, 10),
    Number.parseInt(rawMinor, 10),
    Number.parseInt(rawPatch, 10),
  ];
}

/**
 * Darwin kernel releases map to macOS versions by offsetting the major version: Darwin 21 is
 * macOS 12, Darwin 22 is macOS 13, and so on. Releases below Darwin 20 predate that mapping and
 * are left unchecked.
 */
export function darwinReleaseToMacOSVersion(release: string): string | null {
  const parts = parseVersion(release);
  if (!parts) {
    return null;
  }
  const [major, minor, patch] = parts;
  if (major < 20) {
    return null;
  }
  return `${major - 9}.${minor}.${patch}`;
}

export function isWorkerdSupported(host: HostPlatform): boolean {
  if (host.platform !== "darwin") {
    return true;
  }
  const version = parseVersion(darwinReleaseToMacOSVersion(host.release) ?? "");
  if (!version) {
    return true;
  }
  for (let index = 0; index < MINIMUM_MACOS_PARTS.length; index += 1) {
    const actual = version[index] ?? 0;
    const minimum = MINIMUM_MACOS_PARTS[index] ?? 0;
    if (actual !== minimum) {
      return actual > minimum;
    }
  }
  return true;
}
