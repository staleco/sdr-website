import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StrictMode } from "react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAnalyticsPreferences } from "../lib/analytics/preferences";
import { routeTree } from "../routeTree.gen";

const token = "a1".repeat(32);
const receive = vi.fn<typeof fetch>();

async function openLink(fragment: string) {
  const history = createMemoryHistory({ initialEntries: [`/unsubscribe${fragment}`] });
  const router = createRouter({ routeTree, history });
  const view = render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  await screen.findByRole("heading", { level: 1 });
  await waitFor(() => expect(history.location.href).toBe("/unsubscribe"));
  return view;
}

describe("waitlist removal", () => {
  afterAll(() => ScrollTrigger.disable());

  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "phc_syntheticprojecttoken");
    vi.stubEnv("VITE_POSTHOG_REGION", "eu");
    createAnalyticsPreferences().grant();
    vi.stubGlobal("fetch", receive);
  });

  afterEach(() => {
    receive.mockReset();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("clears the fragment, waits for confirmation and skips analytics even with consent", async () => {
    let resolve: (response: Response) => void = () => {};
    receive.mockImplementationOnce(
      () =>
        new Promise((finish) => {
          resolve = finish;
        }),
    );
    await openLink(`#${token}`);
    expect(document.title).toBe("Unsubscribe — SDR waitlist");
    expect(receive).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain(token);
    expect(JSON.stringify(localStorage)).not.toContain(token);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Unsubscribe" });
    fireEvent.click(button);
    const pending = screen.getByRole("button", { name: "Unsubscribing…" });
    expect(pending).toBeDisabled();
    fireEvent.click(pending);
    expect(receive).toHaveBeenCalledWith(
      "/waitlist/unsubscribe",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token }),
        credentials: "omit",
        redirect: "error",
      }),
    );
    await act(async () => resolve(new Response(null, { status: 204 })));
    expect(screen.getByRole("heading", { name: "You're off the waitlist." })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Unsubscribe" })).toBeNull();
    expect(receive).toHaveBeenCalledOnce();
  });

  it.each(["", "#bad", `#${token}0`])("handles an invalid link (%#)", async (hash) => {
    await openLink(hash);
    expect(screen.getByText(/open the original unsubscribe link/i)).toBeVisible();
    expect(screen.getByRole("link", { name: "support@sdr.staleco.com" })).toHaveAttribute(
      "href",
      "mailto:support@sdr.staleco.com",
    );
    expect(screen.queryByRole("button", { name: "Unsubscribe" })).toBeNull();
    expect(receive).not.toHaveBeenCalled();
  });

  it("offers a retry on unexpected responses and aborts in-flight work on unmount", async () => {
    receive
      .mockResolvedValueOnce(new Response("<html>"))
      .mockImplementation(() => new Promise(() => {}));
    const view = await openLink(`#${token}`);
    const button = screen.getByRole("button", { name: "Unsubscribe" });
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    view.unmount();
    expect(receive.mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
    expect(receive).toHaveBeenCalledTimes(2);
  });

  it("removes membership independently when sign-in is unavailable", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_WAITLIST_ORIGIN", "https://sdr.staleco.com");
    vi.stubEnv("VITE_ACCOUNTS_URL", "");
    vi.stubGlobal("location", new URL("https://sdr.staleco.com/unsubscribe"));
    receive.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await openLink(`#${token}`);
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Unsubscribe" }));
    expect(await screen.findByRole("heading", { name: "You're off the waitlist." })).toBeVisible();
    expect(receive).toHaveBeenCalledOnce();
  });
});
