import { notice, renderMail } from "./layout.ts";

const subject = "You're on the SDR waitlist";
const thanks = "Thank you for joining the SDR waitlist.";
const next = "We'll email you when access becomes available. There's nothing else you need to do.";

export function confirmation(origin: string, token: string) {
  const leave = `${origin}/unsubscribe#${token}`;
  const privacy = `${origin}/privacy`;
  const text = `${subject}

${thanks}

${next}

— Stale Co.

${notice}

Unsubscribe: ${leave}
Privacy Policy: ${privacy}`;
  const message = renderMail({
    subject,
    icon: "check",
    heading: "You're on the<br>SDR waitlist.",
    content: `<p style="margin:0 0 8px">${thanks}</p><p style="margin:0">${next}</p>`,
    privacy,
    leave,
  });
  return { ...message, text };
}

export type Receipt = ReturnType<typeof confirmation> & { to: string };
