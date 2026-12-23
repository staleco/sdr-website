import { expect, it, vi } from "vitest";
import { renderMail } from "../layout/render";
import { workerSender } from "./cloudflare";
import { deliver } from "./send";

it("delivers a branded transaction with no waitlist settings, links or recipient overrides", async () => {
  const send = vi.fn(async (_message: EmailMessage | EmailMessageBuilder) => ({
    messageId: "test",
  }));
  const sender = workerSender({ EMAIL: { send }, EMAIL_FROM: "no-reply@sdr.staleco.com" });
  if (!sender) throw new Error("Missing sender");
  const message = renderMail({
    subject: "Test receipt",
    label: "RECEIPT",
    icon: "check",
    heading: "Received",
    content: "<p>Received.</p>",
    text: "Received.",
    privacy: "https://sdr.example/privacy",
  });
  const to = "reader@example.test";
  const input = { ...message, to, replyTo: "other@example.test", bcc: "copy@example.test" };
  expect(await deliver(sender, input)).toBe("sent");
  expect(send).toHaveBeenCalledWith({
    ...message,
    to,
    from: { name: "Stale Co.", email: "no-reply@sdr.staleco.com" },
  });
  for (const body of [message.html, message.text]) {
    expect(body).toContain("This is an automated email. Please do not reply.");
    expect(body).not.toMatch(/waitlist|unsubscribe|\/verify/i);
  }
});
