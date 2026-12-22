// Match whole reviewed codes, not slug patterns: even a short slug can be a user ID.
const campaigns = {
  utm_source: ["github", "google", "hackernews", "linkedin", "newsletter", "reddit", "x"],
  utm_medium: ["cpc", "email", "organic", "referral", "social"],
  utm_campaign: ["waitlist", "early-access"],
  utm_content: ["banner", "post", "link"],
  utm_term: ["system-design", "cli", "mcp", "api"],
};

const referringDomains = [
  "github.com",
  "google.com",
  "linkedin.com",
  "news.ycombinator.com",
  "reddit.com",
  "x.com",
];

function campaignCodes(search: string) {
  const codes: Record<string, string> = {};
  if (search.length > 2048) return codes;
  const query = new URLSearchParams(search);
  for (const [name, allowed] of Object.entries(campaigns)) {
    const [value, duplicate] = query.getAll(name);
    if (value && duplicate === undefined && allowed.includes(value)) codes[name] = value;
  }
  return codes;
}

function referringDomain(referrer: string) {
  if (!referrer || referrer.length > 2048) return;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    const domain = url.hostname.replace(/^www\./, "");
    return referringDomains.find((allowed) => allowed === domain);
  } catch {
    return;
  }
}

function browser(agent: string) {
  if (/Edg(e|A|iOS)?\//.test(agent)) return "edge";
  if (/Firefox\/|FxiOS\//.test(agent)) return "firefox";
  if (/Chrome\/|CriOS\//.test(agent)) return "chrome";
  if (/Safari\//.test(agent)) return "safari";
  return "other";
}

function platform(agent: string) {
  if (/Android/.test(agent)) return "android";
  if (/iPhone|iPad|iPod/.test(agent)) return "ios";
  if (/Windows/.test(agent)) return "windows";
  if (/Macintosh/.test(agent)) return "macos";
  if (/Linux/.test(agent)) return "linux";
  return "other";
}

export function discoveryProperties(search: string, referrer: string, userAgent: string) {
  const agent = userAgent.slice(0, 512);
  return {
    ...campaignCodes(search),
    referring_domain: referringDomain(referrer),
    browser_family: browser(agent),
    os_family: platform(agent),
    device_category: /Mobile|Android|iPad|Tablet/.test(agent) ? "mobile" : "desktop",
  };
}
