import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMarketingAnalytics } from "./controller";
import type { MarketingEvent } from "./events";

const view = { name: "marketing_page_viewed", page: "home" } as const;
const click = { name: "marketing_docs_clicked", page: "home" } as const;

function setup(publicLaunch?: boolean) {
  const navigation = { pathname: "/", id: 1 };
  const send = vi.fn<(event: MarketingEvent, signal: AbortSignal) => void | Promise<void>>();
  const analytics = createMarketingAnalytics({
    publicLaunch,
    currentNavigation: () => navigation,
    send,
  });
  const grant = () => analytics.setConsent({ state: "granted", expiresAt: Date.now() + 60_000 });
  return { ...analytics, navigation, send, grant };
}

describe("marketing analytics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("creates no identity or traffic before launch, without opt-in or on excluded paths", async () => {
    const uuid = vi.spyOn(crypto, "randomUUID");
    for (const launch of [undefined, false]) {
      const analytics = setup(launch);
      analytics.grant();
      await analytics.track(view);
      expect(analytics.send).not.toHaveBeenCalled();
      analytics.dispose();
    }

    const { track, navigation, send, grant, setConsent } = setup(true);
    await track(view);
    setConsent({ state: "refused" });
    await track(click);
    grant();
    navigation.pathname = "/sign-up";
    await track(view);
    navigation.pathname = "/";
    const unsafe = { ...view, email: "developer@example.test" };
    await track(unsafe);
    expect(uuid).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();

    await track(click);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toEqual({
      ...click,
      source: "marketing",
      schema_version: 1,
      occurred_at: new Date().toISOString(),
      session_id: expect.any(String),
    });
  });

  it("counts a completed navigation once while allowing independent clicks and revisits", async () => {
    const { track, send, grant, navigation } = setup(true);
    grant();
    await Promise.all([track(view), track(view), track(click), track(click)]);
    navigation.id++;
    await track(view);
    expect(send.mock.calls.map(([event]) => event.name)).toEqual([
      view.name,
      click.name,
      click.name,
      view.name,
    ]);
    expect(new Set(send.mock.calls.map(([event]) => event.session_id)).size).toBe(1);
  });

  it("isolates visits and drops the previous identity and view history on withdrawal", async () => {
    const a = setup(true);
    const b = setup(true);
    a.grant();
    b.grant();
    await a.track(view);
    await b.track(view);
    a.setConsent({ state: "withdrawn" });
    expect(await a.track(click)).toBe("skipped");
    a.grant();
    await a.track(view);
    const events = [...a.send.mock.calls, ...b.send.mock.calls];
    expect(new Set(events.map(([event]) => event.session_id)).size).toBe(3);
    a.dispose();
    expect(await a.track(click)).toBe("skipped");
  });

  it.each(["withdrawal", "expiry", "timeout"])("cancels a stalled send on %s", async (reason) => {
    const { send, grant, track, setConsent } = setup(true);
    send.mockImplementation(() => new Promise<void>(() => {}));
    grant();
    if (reason === "expiry") setConsent({ state: "granted", expiresAt: Date.now() + 100 });
    const pending = track(click);
    const signal = send.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    if (reason === "withdrawal") setConsent({ state: "withdrawn" });
    else vi.advanceTimersByTime(reason === "expiry" ? 100 : 5000);
    expect(signal?.aborted).toBe(true);
    expect(await pending).toBe("cancelled");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("contains synchronous and asynchronous provider failures without buffering or retry", async () => {
    const { send, grant, track } = setup(true);
    grant();
    send.mockImplementationOnce(() => {
      throw new Error("synthetic failure");
    });
    send.mockRejectedValueOnce(new Error("synthetic rejection"));
    expect(await track(click)).toBe("failed");
    expect(await track(click)).toBe("failed");
    expect(await track(click)).toBe("sent");
    expect(send).toHaveBeenCalledTimes(3);
  });
});
