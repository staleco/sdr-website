import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  await screen.findByRole("heading", { name: "Leave the SDR waitlist" });
  await waitFor(() => expect(history.location.href).toBe("/unsubscribe"));
  return view;
}

describe("waitlist removal", () => {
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
    expect(receive).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain(token);
    expect(JSON.stringify(localStorage)).not.toContain(token);
    expect(screen.queryByRole("textbox")).toBeNull();
    const button = screen.getByRole("button", { name: "Unsubscribe" });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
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
    expect(screen.getByRole("status")).toHaveTextContent(/has been removed/i);
    expect(screen.queryByRole("button")).toBeNull();
    expect(receive).toHaveBeenCalledOnce();
  });

  it.each(["", "#bad", `#${token}0`])("handles an invalid link (%#)", async (hash) => {
    await openLink(hash);
    expect(screen.getByText(/open the full unsubscribe link/i)).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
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
    fireEvent.click(button);
    view.unmount();
    expect(receive.mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
    expect(receive).toHaveBeenCalledTimes(2);
  });
});
