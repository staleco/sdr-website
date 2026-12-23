import artwork from "./artwork.json" with { type: "json" };

const notice = "This is an automated email. Please do not reply.";

// Figma PNGs at 2x, embedded as MIME parts. Mail readers never have to fetch artwork.
type ImageName = keyof typeof artwork;
type Icon = "check" | "verify";
interface Template {
  subject: string;
  icon: Icon;
  label: string;
  heading: string;
  content: string;
  text: string;
  privacy: string;
  unsubscribe?: string;
}

function attachment(name: ImageName) {
  return {
    filename: `${name}.png`,
    disposition: "inline",
    contentId: name,
    type: "image/png",
    content: Uint8Array.from(atob(artwork[name]), (byte) => byte.charCodeAt(0)),
  } as const;
}

function image(name: ImageName, size: number) {
  const hidden = name.endsWith("-dark") || name.startsWith("small-");
  return `<img src="cid:${name}" alt="" width="${size}" height="${size}"
    class="${name.replace("-", " ")}" style="display:${hidden ? "none" : "block"};border:0;mso-hide:${hidden ? "all" : "none"}">`;
}

// Inline the light desktop baseline for clients that strip style blocks.
const responsive = `
@media screen and (max-width: 520px) {
  .gutter { padding:0 24px !important }
  .masthead { padding:24px 0 !important }
  .message { padding:36px 0 !important }
  .headline { font-size:34px !important;line-height:34px !important;font-weight:900 !important;letter-spacing:-1px !important }
  .copy { padding-top:24px !important }
  .art { width:84px !important }
  .rings.light { display:none !important }
  .small.light { display:block !important }
  .footer { padding:24px 0 32px !important }
}
@media screen and (max-width: 359px) {
  .gutter { padding:0 16px !important }
  .headline { font-size:28px !important;line-height:30px !important }
}
@media (prefers-color-scheme:dark) {
  .paper { background:#181818 !important;color:#f4f2ed !important }
  .message { border-color:#414141 !important }
  .copy,.footer { color:#b8b8b8 !important }
  .accent { color:#8cd4b0 !important }
  .button { background:#f4f2ed !important;color:#181818 !important }
  img.light { display:none !important }
  img.dark { display:block !important }
  img.small.dark { display:none !important }
}
@media (prefers-color-scheme:dark) and (max-width:520px) {
  img.rings.dark,img.small.light { display:none !important }
  img.small.dark { display:block !important }
}`;

const table = 'role="presentation" cellspacing="0" cellpadding="0" border="0"';

function masthead() {
  return `<table ${table} width="100%"><tr>
    <td width="22">${image("brand", 22)}</td>
    <td style="padding-left:9px;font-weight:700;letter-spacing:-.3px">SDR</td>
    <td width="48"><table ${table} width="48"><tr>
      ${["#8cd4b0", "#e3a0c3", "#e5c158"].map((color) => `<td width="16" height="3" bgcolor="${color}"></td>`).join("")}
    </tr></table></td>
  </tr></table>`;
}

function headline({ icon, heading, label }: Template) {
  const check = icon === "check";
  const badge = check ? "background:#8cd4b0;border-radius:50%;padding:2px" : "";
  const status = check ? image("check", 14) : image("verify-light", 18) + image("verify-dark", 18);
  return `<table ${table} width="100%"><tr>
    <td valign="middle">
      <table ${table}><tr>
        <td style="${badge}">${status}</td>
        <td class="accent" style="padding-left:8px;color:#1f6b4b;font:500 11px/18px 'Geist Mono',monospace;letter-spacing:1.32px">
          ${label}
        </td>
      </tr></table>
      <h1 class="headline" style="margin:16px 0 0;font-size:54px;line-height:56px;letter-spacing:-3px">${heading}</h1>
    </td>
    <td class="art" valign="middle" width="136">
      ${image("rings-light", 136)}${image("rings-dark", 136)}
      ${image("small-light", 84)}${image("small-dark", 84)}
    </td>
  </tr></table>`;
}

export function actionButton(link: string, label: string) {
  return `<a class="button" href="${link}" style="display:inline-block;background:#181818;color:#f4f2ed;text-decoration:none;font-size:13px;font-weight:500;line-height:44px">
    <span style="display:inline-block;padding:0 22px">${label}</span><span style="display:inline-block;background:#8cd4b0;color:#181818;width:44px;text-align:center">↗</span></a>`;
}

// Only Worker-owned templates supply markup and validated links.
export function renderMail(template: Template) {
  const { subject, content, unsubscribe, privacy } = template;
  const removal = unsubscribe ? `\n\nUnsubscribe: ${unsubscribe}` : "";
  const text = `${subject}\n\n${template.text}\n\n— Stale Co.\n\n${notice}${removal}\nPrivacy Policy: ${privacy}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${subject}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><style>${responsive}</style></head>
<body class="paper" style="margin:0;background:#f4f2ed;color:#181818;font:16px/1.58 'Schibsted Grotesk',Arial,sans-serif">
<table ${table} width="100%"><tr><td align="center">
<table ${table} class="paper" width="600" style="width:100%;max-width:600px;background:#f4f2ed;color:#181818">
  <tr><td class="gutter" align="left" style="padding:0 48px">
    <div class="masthead" style="padding:32px 0">${masthead()}</div>
    <div class="message" style="border-top:1px solid #d5d2ca;border-bottom:1px solid #d5d2ca;padding:48px 0">
      ${headline(template)}
      <div class="copy" style="padding-top:32px;color:#414141">${content}</div>
      <p style="margin:24px 0 0;font-weight:700">— Stale Co.</p>
    </div>
    <div class="footer" style="padding:32px 0 48px;color:#414141;font-size:13px">
      <p style="margin:0 0 16px">${notice}</p>
      ${unsubscribe ? `<a style="color:inherit;margin-right:24px" href="${unsubscribe}">Unsubscribe</a>` : ""}
      <a style="color:inherit" href="${privacy}">Privacy Policy</a>
    </div>
  </td></tr>
</table></td></tr></table></body></html>`;
  const images: ImageName[] = ["brand", "rings-light", "rings-dark", "small-light", "small-dark"];
  if (template.icon === "check") images.push("check");
  else images.push("verify-light", "verify-dark");
  return { subject, html, text, attachments: images.map(attachment) };
}
