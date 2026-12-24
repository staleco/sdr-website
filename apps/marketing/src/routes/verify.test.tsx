import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StrictMode } from "react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAnalyticsPreferences } from "../lib/analytics/preferences";
import { InitialWaitlistLink, captureWaitlistLink } from "../lib/use-waitlist-link";
import { routeTree } from "../routeTree.gen";

const token = "b2".repeat(32);
const receive = vi.fn<typeof fetch>();
const confirm = () => screen.getByRole("button", { name: "Confirm my email" });
const result = (status: string) => Response.json({ data: { status } });

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function openLink(fragment = `#${token}`, initial?: ReturnType<typeof captureWaitlistLink>) {
  const history = createMemoryHistory({ initialEntries: [`/verify${fragment}`] });
  const router = createRouter({ routeTree, history });
  const view = render(
    <StrictMode>
      <InitialWaitlistLink.Provider value={initial}>
        <RouterProvider router={router} />
      </InitialWaitlistLink.Provider>
    </StrictMode>,
  );
  await screen.findByRole("heading", { level: 1 });
  await waitFor(() => expect(history.location.href).toBe("/verify"));
  return view;
}

describe("email confirmation", () => {
  afterAll(() => ScrollTrigger.disable());

  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_syntheticprojecttoken");
    vi.stubEnv("VITE_POSTHOG_REGION", "eu");
    vi.stubGlobal("fetch", receive);
  });

  afterEach(() => {
    vi.useRealTimers();
    history.replaceState(null, "", "/");
    receive.mockReset();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("removes a direct link before router startup and never restores it on a later visit", async () => {
    history.replaceState(null, "", `/verify#${token}`);
    const initial = captureWaitlistLink();
    expect(location.hash).toBe("");
    expect(history.state).toBeNull();
    const view = await openLink("", initial);
    expect(confirm()).toBeEnabled();
    view.unmount();
    await openLink("", initial);
    expect(screen.getByRole("heading", { name: "This link isn't valid." })).toBeVisible();
    expect(receive).not.toHaveBeenCalled();
  });

  it("skips navigation without replacing the verification link or submitting it", async () => {
    const previousTitle = document.title;
    const view = await openLink();
    expect(document.title).toBe("Verify your email — SDR waitlist");
    const main = screen.getByRole("main");
    Object.assign(main, { scrollIntoView: vi.fn() });
    const skip = screen.getByRole("link", { name: "Skip to content" });
    skip.focus();
    expect(fireEvent.click(skip)).toBe(false);
    expect(main).toHaveFocus();
    expect(confirm()).toBeEnabled();
    expect(receive).not.toHaveBeenCalled();
    view.unmount();
    expect(document.title).toBe(previousTitle);
  });

  it("starts immediately and keeps Verifying visible for one second on a fast response", async () => {
    receive.mockResolvedValueOnce(result("joined"));
    await openLink();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    expect(receive).toHaveBeenCalledOnce();
    expect(screen.getByText("Verifying")).toBeVisible();
    await advance(999);
    expect(screen.getByText("Verifying")).toBeVisible();
    const pending = screen.getByRole("button", { name: "Verifying…" });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    await advance(1);
    expect(screen.getByText("Waitlist confirmed")).toBeVisible();
    expect(screen.getByRole("heading", { name: "You're on the SDR waitlist." })).toHaveFocus();
    expect(receive).toHaveBeenCalledOnce();
  });

  it("waits for a slow POST and counts the new membership without an extra delay", async () => {
    createAnalyticsPreferences().grant();
    let finish: (response: Response) => void = () => {};
    receive.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    receive.mockResolvedValueOnce(new Response());
    await openLink();
    expect(receive).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain(token);
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain(token);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/");
    vi.useFakeTimers();
    fireEvent.click(confirm());
    await advance(1_500);
    const pending = screen.getByRole("button", { name: "Verifying…" });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(receive).toHaveBeenCalledOnce();
    expect(receive).toHaveBeenCalledWith(
      "/waitlist/verify",
      expect.objectContaining({
        method: "POST",
        mode: "same-origin",
        credentials: "omit",
        redirect: "error",
        body: JSON.stringify({ token }),
      }),
    );
    await act(async () => finish(result("joined")));
    expect(screen.getByRole("heading", { name: "You're on the SDR waitlist." })).toHaveFocus();
    expect(receive).toHaveBeenCalledTimes(2);
    const analytics = receive.mock.calls[1]?.[1];
    expect(analytics?.referrerPolicy).toBe("no-referrer");
    expect(JSON.parse(String(analytics?.body))).toEqual({
      api_key: "phc_syntheticprojecttoken",
      event: "waitlist_registration_completed",
      distinct_id: expect.stringMatching(/^[a-f0-9-]{36}$/),
      timestamp: expect.any(String),
      properties: {
        page: "verify",
        schema_version: 3,
        source: "marketing",
        $ip: null,
        $geoip_disable: true,
        $process_person_profile: false,
      },
    });
    expect(String(analytics?.body)).not.toContain(token);
  });

  it.each([
    ["already_confirmed", "Already on the waitlist.", "/"],
    ["expired", "This link has expired.", "/#waitlist"],
    ["invalid", "This link isn't valid.", "/#waitlist"],
  ])("handles %s without resending or tracking", async (status, name, href) => {
    createAnalyticsPreferences().grant();
    receive.mockResolvedValueOnce(result(status));
    await openLink();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    await advance(1_000);
    expect(screen.getByRole("heading", { name })).toHaveFocus();
    const action = href === "/" ? "Return to SDR" : "Request a new link";
    expect(screen.getByRole("link", { name: action })).toHaveAttribute("href", href);
    expect(receive).toHaveBeenCalledOnce();
  });

  it.each(["", "#bad", `#${token}0`])("does not submit a malformed link (%#)", async (hash) => {
    await openLink(hash);
    expect(screen.getByRole("heading", { name: "This link isn't valid." })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirm my email" })).toBeNull();
    expect(screen.queryByText("Allow optional analytics?")).toBeNull();
    expect(receive).not.toHaveBeenCalled();
  });

  it("retries uncertain responses without counting a replay", async () => {
    createAnalyticsPreferences().grant();
    receive
      .mockResolvedValueOnce(Response.json({ data: { status: "joined", extra: true } }))
      .mockResolvedValueOnce(new Response("<html>"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(result("already_confirmed"));
    await openLink();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    for (let i = 0; i < 3; i++) {
      await advance(1_000);
      const retry = screen.getByRole("button", { name: "Try again" });
      expect(screen.getByRole("alert")).toHaveTextContent("support@sdr.staleco.com");
      fireEvent.click(retry);
      expect(screen.getByText("Verifying")).toBeVisible();
    }
    await advance(1_000);
    expect(screen.getByRole("heading", { name: "Already on the waitlist." })).toBeVisible();
    expect(receive).toHaveBeenCalledTimes(4);
    expect(receive.mock.calls.every(([url]) => url === "/waitlist/verify")).toBe(true);
  });

  it.each(["unknown", "refused", "withdrawn"])("confirms with %s consent", async (choice) => {
    const preferences = createAnalyticsPreferences();
    if (choice === "refused") preferences.refuse();
    if (choice === "withdrawn") preferences.grant();
    receive.mockResolvedValueOnce(result("joined"));
    await openLink();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    if (choice === "withdrawn") preferences.withdraw();
    await advance(1_000);
    expect(screen.getByRole("heading", { name: "You're on the SDR waitlist." })).toBeVisible();
    expect(receive).toHaveBeenCalledOnce();
  });

  it("drops a fast result when navigating away during the loading interval", async () => {
    createAnalyticsPreferences().grant();
    receive.mockResolvedValueOnce(result("joined"));
    const view = await openLink();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    await advance(500);
    view.unmount();
    await advance(500);
    expect(receive).toHaveBeenCalledOnce();
  });

  it("aborts in-flight confirmation and drops a late success on navigation", async () => {
    createAnalyticsPreferences().grant();
    let finish = () => {};
    receive.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(result("joined"));
        }),
    );
    const view = await openLink();
    fireEvent.click(confirm());
    view.unmount();
    expect(receive.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    await act(async () => finish());
    expect(receive).toHaveBeenCalledOnce();
  });

  it("confirms membership independently when sign-in is unavailable", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_WAITLIST_ORIGIN", "https://sdr.staleco.com");
    vi.stubEnv("VITE_ACCOUNTS_URL", "");
    vi.stubGlobal("location", new URL("https://sdr.staleco.com/verify"));
    receive.mockResolvedValueOnce(result("joined"));
    await openLink();
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    vi.useFakeTimers();
    fireEvent.click(confirm());
    await advance(1_000);
    expect(screen.getByRole("heading", { name: "You're on the SDR waitlist." })).toBeVisible();
  });
});
