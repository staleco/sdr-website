const subject = "You're on the SDR waitlist";
const thanks = "Thank you for joining the SDR waitlist.";
const next = "We'll email you when access becomes available. There's nothing else you need to do.";
const notice = "This is an automated email. Please do not reply.";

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
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${subject}</title></head>
<body style="font-family:system-ui,sans-serif;line-height:1.6">
  <main style="max-width:34em;margin:auto;padding:1.5em">
    <strong style="font-family:monospace;letter-spacing:.12em">SDR / SYSTEM DESIGN RECORD</strong>
    <h1 style="line-height:1.2">${subject}</h1>
    <p>${thanks}</p><p>${next}</p>
    <p>— Stale Co.</p>
    <hr>
    <p>${notice}</p>
    <a href="${leave}">Unsubscribe</a> · <a href="${privacy}">Privacy Policy</a>
  </main>
</body></html>`;
  return { subject, html, text };
}

export type Receipt = ReturnType<typeof confirmation> & { to: string };
