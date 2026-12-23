import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SendMessage } from "../src/email/delivery/send.ts";
import { processMail } from "../src/waitlist/mail.ts";
import type { Query } from "../src/waitlist/registrations.ts";

// A private development mailbox, never mounted as an HTTP directory.
export function previewMail(directory: string): SendMessage {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return async ({ html, attachments }) => {
    let preview = html;
    for (const { contentId, content, type } of attachments) {
      const data = Buffer.from(content).toString("base64");
      preview = preview.replaceAll(`cid:${contentId}`, `data:${type};base64,${data}`);
    }
    const name = join(directory, crypto.randomUUID());
    try {
      writeFileSync(`${name}.tmp`, preview, { flag: "wx", mode: 0o600 });
      renameSync(`${name}.tmp`, `${name}.html`);
    } finally {
      rmSync(`${name}.tmp`, { force: true });
    }
  };
}

export function startMail(query: Query, send: SendMessage) {
  const delivery = { origin: "http://localhost:5173", send };
  let active: Promise<void> | undefined;
  const tick = () => {
    if (active) return;
    active = processMail(query, delivery)
      .catch(() => console.error("Local mail processing unavailable"))
      .finally(() => {
        active = undefined;
      });
  };
  const timer = setInterval(tick, 1000);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
