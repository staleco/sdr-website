import type { SendMessage } from "./send.ts";

type MailConfig = Partial<Pick<Env, "EMAIL" | "EMAIL_FROM">>;

export function workerSender(config: MailConfig): SendMessage | undefined {
  const { EMAIL: mail, EMAIL_FROM: email } = config;
  if (typeof mail?.send !== "function" || email !== "no-reply@sdr.staleco.com") return;
  return async ({ to, subject, text, html, attachments }) => {
    await mail.send({ to, subject, text, html, attachments, from: { name: "Stale Co.", email } });
  };
}
