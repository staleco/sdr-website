import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_POLICY_VERSION,
  ANALYTICS_PREFERENCE_KEY,
  createAnalyticsPreferences,
} from "../lib/analytics/preferences";
import { AnalyticsConsent } from "./AnalyticsConsent";

describe("AnalyticsConsent", () => {
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("defaults to off and stores an explicit grant until withdrawal", () => {
    render(<AnalyticsConsent />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Analytics preferences" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/no choice saved/i);
    expect(localStorage.getItem(ANALYTICS_PREFERENCE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Allow analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/allowed until/i);
    const stored = localStorage.getItem(ANALYTICS_PREFERENCE_KEY);
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored ?? "null")).toEqual({
      state: "granted",
      policyVersion: ANALYTICS_POLICY_VERSION,
      expiresAt: expect.any(Number),
    });

    fireEvent.click(screen.getByRole("button", { name: "Withdraw consent" }));
    expect(screen.getByRole("status")).toHaveTextContent(/consent withdrawn/i);
    expect(createAnalyticsPreferences().read().state).toBe("withdrawn");
  });

  it("persists a decline and allows changing the choice later", () => {
    render(<AnalyticsConsent />);

    fireEvent.click(screen.getByRole("button", { name: "Decline analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/analytics declined/i);
    expect(createAnalyticsPreferences().read().state).toBe("refused");

    fireEvent.click(screen.getByRole("button", { name: "Allow analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent(/allowed until/i);
  });

  it("links to the privacy notice unless embedded inside it", () => {
    const { rerender } = render(<AnalyticsConsent />);
    expect(screen.getByRole("link", { name: "Read the privacy notice" })).toHaveAttribute(
      "href",
      "/privacy",
    );

    rerender(<AnalyticsConsent showNoticeLink={false} />);
    expect(screen.queryByRole("link", { name: "Read the privacy notice" })).not.toBeInTheDocument();
  });

  it("shows the original expiry and stops showing permission at that time", () => {
    vi.useFakeTimers();
    const expiresAt = Date.now() + 60_000;
    localStorage.setItem(
      ANALYTICS_PREFERENCE_KEY,
      JSON.stringify({ state: "granted", policyVersion: ANALYTICS_POLICY_VERSION, expiresAt }),
    );
    render(<AnalyticsConsent />);

    expect(screen.getByRole("status")).toHaveTextContent(new Date(expiresAt).toLocaleString());
    expect(screen.getByRole("button", { name: "Withdraw consent" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("status")).toHaveTextContent(/expired/i);
  });

  it("honors a withdrawal in a second tab", () => {
    createAnalyticsPreferences().grant();
    render(<AnalyticsConsent />);
    createAnalyticsPreferences().withdraw();
    fireEvent(window, new StorageEvent("storage", { key: ANALYTICS_PREFERENCE_KEY }));
    expect(screen.getByRole("status")).toHaveTextContent(/withdrawn/i);
  });

  it("explains unavailable storage without offering to turn analytics on", () => {
    render(<AnalyticsConsent preferences={createAnalyticsPreferences({ storage: null })} />);
    expect(screen.getByRole("status")).toHaveTextContent(/off for this visit/i);
    expect(screen.queryByRole("button", { name: "Allow analytics" })).toBeNull();
  });
});
