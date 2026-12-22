import { notice, renderMail, verifyButton } from "./layout.ts";

const introductions = {
  signup:
    "You're almost on the SDR waitlist. Confirm your email address to receive availability updates.",
  add: "An SDR administrator added your address for confirmation. Confirm only if you want to join the SDR waitlist.",
  invite:
    "Stale Co. invites you to join the SDR waitlist. Confirm your email to hear when SDR becomes available.",
};
const help = "support@sdr.staleco.com";
export function verification(
  origin: string,
  token: string,
  expiresAt: number,
  kind: keyof typeof introductions = "signup",
) {
  const subject =
    kind === "invite"
      ? "You're invited to join the SDR waitlist"
      : "Confirm your email to join the SDR waitlist";
  const intro = introductions[kind];
  const ignore = "If you don't want to join, ignore this email. You won't be added.";
  const link = `${origin}/verify#${token}`;
  const privacy = `${origin}/privacy`;
  const expiry = `This link expires 24 hours after issue, at ${new Date(expiresAt).toUTCString()}. Use your newest link.`;
  const text = `${subject}

${intro}

Confirm my email: ${link}

${expiry}

${ignore}

Having trouble? Contact ${help} without sharing your link.

— Stale Co.

${notice}
Privacy Policy: ${privacy}`;
  const message = renderMail({
    subject,
    icon: "verify",
    heading: kind === "invite" ? "You're<br>invited." : "Confirm<br>your email.",
    content: `<p style="margin:0 0 24px">${intro}</p>${verifyButton(link)}
      <p style="margin:24px 0 0">${expiry}<br>${ignore}</p>
      <p style="margin:16px 0 0">Having trouble? Contact
        <a style="color:inherit" href="mailto:${help}">${help}</a> without sharing your link.</p>`,
    privacy,
  });
  return { ...message, text };
}
