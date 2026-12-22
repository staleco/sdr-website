import { once } from "node:events";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { localReview } from "../../admin/scripts/local-review";
import { openDatabase } from "./local-server";
import { startReviewServer } from "./review-server";

it("connects the Node admin transport to private SQLite without a public listener", async () => {
  const directory = mkdtempSync(join(tmpdir(), "sdr-"));
  const db = openDatabase(":memory:");
  const socket = join(directory, "admin", "review.sock");
  const client = localReview(socket);
  const filter = { search: "", invitation: "all", status: "all", after: 0 } as const;
  try {
    const server = startReviewServer(directory, async (sql, ...args) =>
      db.prepare(sql).all(...args),
    );
    try {
      await once(server, "listening");
      expect(server.address()).toBe(socket);
      expect(statSync(join(directory, "admin")).mode & 0o077).toBe(0);
      const email = "reader@example.test";
      expect(await client.review({ action: "invite", actor: "user_admin", email })).toBe("ok");
      expect(await client.review({ action: "search", filter })).toMatchObject({
        totals: { confirmed: 0, pending: 1 },
        entries: [{ email, invitation: "queued" }],
      });
    } finally {
      const closed = once(server, "close");
      server.close();
      await closed;
    }
    await expect(client.review({ action: "search", filter })).rejects.toThrow("unavailable");
  } finally {
    db.close();
    rmSync(directory, { recursive: true });
  }
});
