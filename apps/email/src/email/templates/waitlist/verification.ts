import { actionButton, renderMail } from "../../layout/render.ts";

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
  const action = "Confirm my email";
  const text = `${intro}

${action}: ${link}

${expiry}

${ignore}

Having trouble? Contact ${help} without sharing your link.`;
  return renderMail({
    subject,
    text,
    icon: "verify",
    label: "EMAIL VERIFICATION",
    heading: kind === "invite" ? "You're<br>invited." : "Confirm<br>your email.",
    content: `<p style="margin:0 0 24px">${intro}</p>${actionButton(link, action)}
      <p style="margin:24px 0 0">${expiry}<br>${ignore}</p>
      <p style="margin:16px 0 0">Having trouble? Contact
        <a style="color:inherit" href="mailto:${help}">${help}</a> without sharing your link.</p>`,
    privacy,
  });
}
