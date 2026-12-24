import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StrictMode } from "react";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WidgetOptions } from "../lib/turnstile";
import { routeTree } from "../routeTree.gen";

const signup = vi.fn<typeof fetch>();
const scriptSelector = 'script[src^="https://challenges.cloudflare.com/turnstile/"]';

function mockWidget() {
  const render = vi.fn((_node: HTMLElement, _options: WidgetOptions) => "widget");
  const widget = { render, reset: vi.fn(), remove: vi.fn() };
  vi.stubGlobal("turnstile", widget);
  return widget;
}

async function form() {
  const history = createMemoryHistory({ initialEntries: ["/access"] });
  const router = createRouter({ routeTree, history });
  const view = render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  const email = await screen.findByRole("textbox", { name: "Email address" });
  const button = screen.getByRole("button", { name: "Join Waitlist" });
  fireEvent.change(email, { target: { value: "reader@example.test" } });
  return { email, button, unmount: view.unmount };
}

describe("waitlist challenge", () => {
  afterAll(() => ScrollTrigger.disable());

  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", undefined);
    vi.stubEnv("VITE_WAITLIST_INTAKE", "true");
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", undefined);
    vi.stubGlobal("fetch", signup.mockResolvedValue(Response.json({ data: { accepted: true } })));
  });

  afterEach(() => {
    signup.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    document.querySelector(scriptSelector)?.remove();
  });

  it("loads only on valid submission and recovers from a blocked script", async () => {
    const { email, button } = await form();
    fireEvent.change(email, { target: { value: "invalid" } });
    fireEvent.click(button);
    expect(document.querySelector(scriptSelector)).toBeNull();
    fireEvent.change(email, { target: { value: "reader@example.test" } });
    fireEvent.click(button);
    const scripts = document.querySelectorAll(scriptSelector);
    expect(scripts).toHaveLength(1);
    fireEvent.error(scripts.item(0));
    expect(await screen.findByRole("alert")).toHaveTextContent(/security check again/i);
    expect(signup).not.toHaveBeenCalled();
    fireEvent.click(button);
    const retry = document.querySelector(scriptSelector);
    expect(retry).not.toBe(scripts.item(0));
    if (!retry) throw new Error("Missing retry script");
    const widget = mockWidget();
    fireEvent.load(retry);
    await waitFor(() => expect(widget.render).toHaveBeenCalledOnce());
    expect(widget.render.mock.calls[0]?.[1]).toMatchObject({
      action: "waitlist_signup",
      sitekey: "1x00000000000000000000AA",
      "response-field": false,
    });
    expect(email).toHaveAttribute("readonly");
    expect(button).toBeDisabled();
    expect(signup).not.toHaveBeenCalled();
    const options = widget.render.mock.calls[0]?.[1];
    act(() => {
      options?.callback("first");
      options?.callback("second");
    });
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument();
    expect(signup).toHaveBeenCalledOnce();
    expect(widget.reset).toHaveBeenCalledWith("widget");
    expect(widget.remove).toHaveBeenCalledWith("widget");
  });

  it.each(["expired-callback", "timeout-callback", "error-callback"] as const)(
    "discards a stale token after %s and cleans up on unmount",
    async (event) => {
      const widget = mockWidget();
      const { button, email, unmount } = await form();
      fireEvent.click(button);
      await waitFor(() => expect(widget.render).toHaveBeenCalledOnce());
      const first = widget.render.mock.calls[0]?.[1];
      act(() => {
        first?.[event]();
      });
      expect(await screen.findByRole("alert")).toHaveTextContent(/security check again/i);
      expect(email).toHaveValue("reader@example.test");
      expect(button).toBeEnabled();
      fireEvent.click(button);
      await waitFor(() => expect(widget.render).toHaveBeenCalledTimes(2));
      first?.callback("expired");
      unmount();
      widget.render.mock.calls[1]?.[1].callback("late");
      await Promise.resolve();
      expect(widget.remove).toHaveBeenCalledTimes(2);
      expect(signup).not.toHaveBeenCalled();
    },
  );

  it("asks visitors to check back later on a 503 and keeps their valid email", async () => {
    signup.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const widget = mockWidget();
    const { email, button } = await form();
    fireEvent.click(button);
    await waitFor(() => expect(widget.render).toHaveBeenCalledOnce());
    act(() => widget.render.mock.calls[0]?.[1].callback("synthetic-challenge"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Waitlist signup is temporarily unavailable. Please check back later.",
    );
    expect(email).toHaveValue("reader@example.test");
    expect(email).toBeValid();
    expect(signup).toHaveBeenCalledOnce();
  });

  it("refuses a test key in a production build", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "1x00000000000000000000AA");
    const widget = mockWidget();
    const { button } = await form();
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /signup is temporarily unavailable/i,
    );
    expect(widget.render).not.toHaveBeenCalled();
    expect(signup).not.toHaveBeenCalled();
  });

  it("completes signup independently when sign-in is unavailable in production", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_WAITLIST_ORIGIN", "https://sdr.staleco.com");
    vi.stubEnv("VITE_ACCOUNTS_URL", "");
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "0x4AAAAAAA00000000000000");
    vi.stubGlobal("location", new URL("https://sdr.staleco.com"));
    const widget = mockWidget();
    const { button } = await form();
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(widget.render).toHaveBeenCalledOnce());
    act(() => widget.render.mock.calls[0]?.[1].callback("synthetic-challenge"));
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument();
    expect(signup).toHaveBeenCalledOnce();
  });
});
