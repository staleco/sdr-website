import type { renderMail } from "../layout/render.ts";

export type Message = ReturnType<typeof renderMail> & { to: string };
export type SendMessage = (message: Message) => Promise<void>;
export type Outcome = "sent" | "retry" | "failed";

// A timeout cannot cancel provider acceptance. Each domain owns its retry policy.
export async function deliver(send: SendMessage, message: Message): Promise<Outcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"retry">((resolve) => {
    timer = setTimeout(() => resolve("retry"), 10_000);
  });
  try {
    return await Promise.race([send(message).then(() => "sent" as const), deadline]);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "E_RECIPIENT_SUPPRESSED" || code === "E_VALIDATION_ERROR") return "failed";
    return "retry";
  } finally {
    clearTimeout(timer);
  }
}
