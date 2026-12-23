function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function digest(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return hex(new Uint8Array(hash));
}

export async function createLink() {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  return { token, hash: await digest(token) };
}

export function linkDigest(value: unknown) {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 1) return;
  if (!("token" in value) || typeof value.token !== "string") return;
  if (!/^[a-f0-9]{64}$/.test(value.token)) return;
  return digest(value.token);
}
