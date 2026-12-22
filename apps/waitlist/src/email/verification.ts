import { notice, renderMail, verifyButton } from "./layout.ts";

const subject = "Confirm your email to join the SDR waitlist";
const intro =
  "You're almost on the SDR waitlist. Confirm your email address to receive early access invitations and updates.";
const help = "support@sdr.stale.com";
const ignore = "If you didn't request this, you can safely ignore this email.";

export function verification(origin: string, token: string, expiresAt: number) {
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
    heading: "Confirm<br>your email.",
    content: `<p style="margin:0 0 24px">${intro}</p>${verifyButton(link)}
      <p style="margin:24px 0 0">${expiry}<br>${ignore}</p>
      <p style="margin:16px 0 0">Having trouble? Contact
        <a style="color:inherit" href="mailto:${help}">${help}</a> without sharing your link.</p>`,
    privacy,
  });
  return { ...message, text };
}
