import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createLocalServer } from "./local-server.ts";

const directory = join(import.meta.dirname, "../.local");
mkdirSync(directory, { recursive: true, mode: 0o700 });
const server = createLocalServer(join(directory, "waitlist.sqlite"));
server.listen(8788, "127.0.0.1", () => {
  console.info("Local waitlist on http://127.0.0.1:8788 (Node + SQLite, Turnstile test mode)");
});

process.once("SIGINT", () => server.close());
process.once("SIGTERM", () => server.close());
