import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createConsentGate } from "./consent";

describe("analytics consent", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(["unknown", "refused", "expired", "withdrawn", "unavailable"] as const)(
    "denies by default and revokes active work when %s",
    (state) => {
      const gate = createConsentGate();
      expect(gate.currentSignal()).toBeUndefined();
      gate.setConsent({ state: "granted", expiresAt: Date.now() + 1000 });
      const signal = gate.currentSignal();
      gate.setConsent({ state });
      expect(signal?.aborted).toBe(true);
      expect(gate.currentSignal()).toBeUndefined();
    },
  );

  it("rejects invalid or stale grants, including replacements for a valid grant", () => {
    const gate = createConsentGate();
    gate.setConsent({ state: "granted", expiresAt: Date.now() + 1000 });
    for (const expiresAt of [Number.NaN, Number.POSITIVE_INFINITY, Date.now(), Date.now() - 1]) {
      gate.setConsent({ state: "granted", expiresAt });
      expect(gate.currentSignal()).toBeUndefined();
    }
  });

  it("rechecks the deadline even if the expiry timer was suspended", () => {
    const gate = createConsentGate();
    const expiresAt = Date.now() + 1000;
    gate.setConsent({ state: "granted", expiresAt });
    const signal = gate.currentSignal();
    vi.setSystemTime(expiresAt);
    expect(gate.currentSignal()).toBeUndefined();
    expect(signal?.aborted).toBe(true);
  });

  it("keeps a long grant until its deadline, beyond the browser timer limit", () => {
    const gate = createConsentGate();
    const duration = 30 * 24 * 60 * 60 * 1000;
    gate.setConsent({ state: "granted", expiresAt: Date.now() + duration });
    const signal = gate.currentSignal();
    vi.advanceTimersByTime(duration - 1);
    expect(signal?.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(signal?.aborted).toBe(true);
  });
});
