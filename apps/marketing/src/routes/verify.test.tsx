import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAnalyticsPreferences } from "../lib/analytics/preferences";
import { InitialWaitlistLink, captureWaitlistLink } from "../lib/use-waitlist-link";
import { routeTree } from "../routeTree.gen";

const token = "b2".repeat(32);
const receive = vi.fn<typeof fetch>();
const confirm = () => screen.getByRole("button", { name: "Confirm my email" });
const result = (status: string) => Response.json({ data: { status } });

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
  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_syntheticprojecttoken");
    vi.stubEnv("VITE_POSTHOG_REGION", "eu");
    vi.stubGlobal("fetch", receive);
  });

  afterEach(() => {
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

  it("clears the fragment, waits for an explicit POST and counts only a new membership", async () => {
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
    fireEvent.click(confirm());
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
    fireEvent.click(confirm());
    expect(await screen.findByRole("heading", { name })).toHaveFocus();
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
    fireEvent.click(confirm());
    for (let i = 0; i < 3; i++) {
      const retry = await screen.findByRole("button", { name: "Try again" });
      expect(screen.getByRole("alert")).toHaveTextContent("support@sdr.staleco.com");
      fireEvent.click(retry);
    }
    expect(await screen.findByRole("heading", { name: "Already on the waitlist." })).toBeVisible();
    expect(receive).toHaveBeenCalledTimes(4);
    expect(receive.mock.calls.every(([url]) => url === "/waitlist/verify")).toBe(true);
  });

  it.each(["unknown", "refused", "withdrawn"])("confirms with %s consent", async (choice) => {
    const preferences = createAnalyticsPreferences();
    if (choice === "refused") preferences.refuse();
    if (choice === "withdrawn") preferences.grant();
    receive.mockResolvedValueOnce(result("joined"));
    await openLink();
    fireEvent.click(confirm());
    if (choice === "withdrawn") preferences.withdraw();
    expect(
      await screen.findByRole("heading", { name: "You're on the SDR waitlist." }),
    ).toBeVisible();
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
});
