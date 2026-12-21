/**
 * Minimal `.dev.vars` / `.env` reader for the dev-only Node BFF. It only ever reads allowlisted
 * keys, never mutates `process.env`, and never logs values.
 */
export interface LoadDevVarsOptions {
  /** Absolute paths, highest precedence first. Missing files are ignored. */
  files: readonly string[];
  /** Only these keys are copied into the returned environment. */
  keys: readonly string[];
  baseEnv?: Readonly<Record<string, string | undefined>>;
  readFile?: (path: string) => Promise<string>;
}

export type DevVars = Record<string, string>;

export interface EnvLoader {
  load(): Promise<DevVars>;
  invalidate(): void;
}

/** Memoized loader that can be invalidated so dev servers pick up env edits without restarting. */
export function createEnvLoader(options: LoadDevVarsOptions): EnvLoader {
  let cached: Promise<DevVars> | undefined;
  return {
    load() {
      cached ??= loadDevVars(options);
      return cached;
    },
    invalidate() {
      cached = undefined;
    },
  };
}

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function parseEnvFile(contents: string): DevVars {
  const values: DevVars = {};

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) {
      continue;
    }

    const assignment = line.startsWith("export ") ? line.slice("export ".length).trim() : line;
    const separator = assignment.indexOf("=");
    if (separator <= 0) {
      continue;
    }

    const key = assignment.slice(0, separator).trim();
    if (!KEY_PATTERN.test(key)) {
      continue;
    }

    values[key] = readValue(assignment.slice(separator + 1).trim());
  }

  return values;
}

function readValue(raw: string): string {
  const isDoubleQuoted = raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"');
  const isSingleQuoted = raw.length >= 2 && raw.startsWith("'") && raw.endsWith("'");
  if (isDoubleQuoted || isSingleQuoted) {
    return raw.slice(1, -1);
  }

  const commentStart = raw.indexOf(" #");
  return commentStart === -1 ? raw : raw.slice(0, commentStart).trimEnd();
}

export async function loadDevVars(options: LoadDevVarsOptions): Promise<DevVars> {
  const readFile = options.readFile ?? defaultReadFile;
  const resolved: DevVars = {};

  for (const file of options.files) {
    let contents: string;
    try {
      contents = await readFile(file);
    } catch (error) {
      if (isNotFound(error)) {
        continue;
      }
      throw error;
    }

    const parsed = parseEnvFile(contents);
    for (const key of options.keys) {
      const value = parsed[key];
      if (value !== undefined && resolved[key] === undefined) {
        resolved[key] = value;
      }
    }
  }

  for (const key of options.keys) {
    const value = options.baseEnv?.[key];
    if (value !== undefined && value.length > 0) {
      resolved[key] = value;
    }
  }

  return resolved;
}

async function defaultReadFile(path: string): Promise<string> {
  const { readFile } = await import("node:fs/promises");
  return readFile(path, "utf8");
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}
