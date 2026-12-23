import { renderMail } from "../../layout/render.ts";

const subject = "You're on the SDR waitlist";
const thanks = "Thank you for joining the SDR waitlist.";
const next = "We'll email you when access becomes available. There's nothing else you need to do.";

export function confirmation(origin: string, token: string) {
  return renderMail({
    subject,
    icon: "check",
    label: "WAITLIST CONFIRMED",
    heading: "You're on the<br>SDR waitlist.",
    content: `<p style="margin:0 0 8px">${thanks}</p><p style="margin:0">${next}</p>`,
    text: `${thanks}\n\n${next}`,
    privacy: `${origin}/privacy`,
    unsubscribe: `${origin}/unsubscribe#${token}`,
  });
}
