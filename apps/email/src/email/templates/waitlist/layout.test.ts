import { describe, expect, it } from "vitest";
import { confirmation } from "./confirmation";
import { verification } from "./verification";

const origin = "https://sdr.example";
const token = "a1".repeat(32);
const deadline = Date.UTC(2026, 11, 23, 9);

describe("transactional messages", () => {
  it.each([
    ["verify", verification(origin, token, deadline)],
    ["verify", verification(origin, token, deadline, "add")],
    ["verify", verification(origin, token, deadline, "invite")],
    ["unsubscribe", confirmation(origin, token)],
  ] as const)("keeps the %s link private and embeds all artwork", (path, message) => {
    for (const body of [message.html, message.text]) {
      expect(body.split(token)).toHaveLength(2);
      expect(body).toContain(`${origin}/${path}#${token}`);
      expect(body).toContain("This is an automated email. Please do not reply.");
      expect(body).toContain(`${origin}/privacy`);
      expect(body).not.toContain(path === "verify" ? "/unsubscribe" : "/verify");
    }
    expect(message.html).not.toMatch(/src="(?!cid:)|url\(|@import|<script/i);
    const parts = message.attachments.map((part) => part.contentId);
    const sources = Array.from(message.html.matchAll(/src="cid:([^"]+)"/g), (match) => match[1]);
    expect(sources.sort()).toEqual(parts.sort());
    for (const part of message.attachments) {
      expect(part.disposition).toBe("inline");
      expect(part.type).toBe("image/png");
      expect(part.content.byteLength).toBeGreaterThan(100);
    }
  });
});
