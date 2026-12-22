import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { previewMail } from "./local-mail.ts";
import { createLocalServer } from "./local-server.ts";

const directory = join(import.meta.dirname, "../.local");
mkdirSync(directory, { recursive: true, mode: 0o700 });
const server = createLocalServer(join(directory, "waitlist.sqlite"), {
  mail: previewMail(join(directory, "mail")),
  reviewDirectory: directory,
});
server.listen(8788, "127.0.0.1", () => {
  console.info("Local waitlist on http://127.0.0.1:8788 (Node + SQLite, Turnstile test mode)");
  console.info("Synthetic mail only: open HTML previews in apps/waitlist/.local/mail/");
});

process.once("SIGINT", () => server.close());
process.once("SIGTERM", () => server.close());
