const subject = "Confirm your email to join the SDR waitlist";
const notice = "This is an automated email. Please do not reply.";
const help = "support@sdr.stale.com";
const ignore = "If you didn’t request this email, you can ignore it. You won’t be added.";

export function verification(origin: string, token: string, expiresAt: number) {
  const link = `${origin}/verify#${token}`;
  const privacy = `${origin}/privacy`;
  const expiry = `This link expires ${new Date(expiresAt).toUTCString()}. Use your newest link.`;
  const text = `${subject}

Confirm my email: ${link}

${expiry}

${ignore}

Having trouble? Contact ${help} without sharing your link.

— Stale Co.

${notice}
Privacy Policy: ${privacy}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${subject}</title></head>
<body style="font-family:system-ui,sans-serif;line-height:1.6">
  <main style="max-width:34em;margin:auto;padding:1.5em">
    <strong style="font-family:monospace;letter-spacing:.12em">SDR / SYSTEM DESIGN RECORD</strong>
    <h1 style="line-height:1.2">${subject}</h1>
    <p><a href="${link}">Confirm my email</a></p>
    <p>${expiry}</p><p>${ignore}</p>
    <p>Having trouble? Contact <a href="mailto:${help}">${help}</a> without sharing your link.</p>
    <p>— Stale Co.</p>
    <hr>
    <p>${notice}</p>
    <a href="${privacy}">Privacy Policy</a>
  </main>
</body></html>`;
  return { subject, html, text };
}
