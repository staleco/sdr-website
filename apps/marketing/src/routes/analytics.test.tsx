import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_PREFERENCE_KEY, createAnalyticsPreferences } from "../lib/analytics/preferences";
import type { WidgetOptions } from "../lib/turnstile";
import { routeTree } from "../routeTree.gen";

const token = "phc_syntheticprojecttoken";
const receive = vi.fn<typeof fetch>();

async function visit(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree, history });
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  await screen.findByRole("heading", { level: 1 });
  return router;
}

function events() {
  return receive.mock.calls.map(([, request]) => JSON.parse(String(request?.body)));
}

function submit(email: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Email address" }), {
    target: { value: email },
  });
  fireEvent.click(screen.getByRole("button", { name: "Join Waitlist" }));
}

function enableIntake() {
  vi.stubEnv("VITE_WAITLIST_INTAKE", "true");
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", undefined);
  vi.stubGlobal("turnstile", {
    render: (_element: HTMLElement, options: WidgetOptions) => {
      options.callback("synthetic-challenge");
      return "widget";
    },
    reset: vi.fn(),
    remove: vi.fn(),
  });
  const intake = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", (url: RequestInfo | URL, init?: RequestInit) =>
    url === "/waitlist/signup" ? intake(url, init) : receive(url, init),
  );
  return intake;
}

describe("waitlist analytics", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_WAITLIST_INTAKE", undefined);
    vi.stubEnv("VITE_WAITLIST_ANALYTICS", "true");
    vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", token);
    vi.stubEnv("VITE_POSTHOG_REGION", "eu");
    vi.stubGlobal("fetch", receive.mockResolvedValue(new Response()));
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    localStorage.clear();
    receive.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["VITE_WAITLIST_ANALYTICS", undefined],
    ["VITE_WAITLIST_ANALYTICS", "false"],
    ["VITE_POSTHOG_PROJECT_TOKEN", "private-token"],
    ["VITE_POSTHOG_REGION", "https://example.test"],
  ])("stays dormant with invalid configuration: %s = %s", async (key, value) => {
    vi.stubEnv(key, value);
    createAnalyticsPreferences().grant();
    const storage = vi.spyOn(Storage.prototype, "getItem");
    await visit("/access");
    submit("guest@example.test");
    expect(storage).not.toHaveBeenCalledWith(ANALYTICS_PREFERENCE_KEY);
    expect(receive).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Accept analytics" })).toBeNull();
  });

  it("sends only explicit actions after acceptance and never reports unsaved registrations", async () => {
    await visit("/?utm_source=github&utm_campaign=waitlist&email=guest%40example.test");
    const panel = within(await screen.findByRole("region", { name: "Allow optional analytics?" }));
    expect(panel.getByRole("link", { name: "Cookie policy" })).toHaveAttribute("href", "/cookies");
    submit("guest@example.test");
    expect(receive).not.toHaveBeenCalled();
    fireEvent.click(panel.getByRole("button", { name: "Accept analytics" }));
    expect(receive).toHaveBeenCalledTimes(1);
    expect(receive.mock.calls[0]?.[0]).toBe("https://eu.i.posthog.com/i/v0/e/");
    expect(receive.mock.calls[0]?.[1]).toMatchObject({
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      method: "POST",
    });
    const [view] = events();
    expect(view).toEqual({
      api_key: token,
      event: "marketing_page_viewed",
      distinct_id: expect.stringMatching(/^[a-f0-9-]{36}$/),
      timestamp: expect.any(String),
      properties: {
        source: "marketing",
        schema_version: 3,
        page: "home",
        $ip: null,
        $geoip_disable: true,
        $process_person_profile: false,
        utm_source: "github",
        utm_campaign: "waitlist",
        device_category: "desktop",
        browser_family: "other",
        os_family: expect.any(String),
      },
    });
    submit("invalid");
    submit("guest@example.test");
    const nav = within(screen.getByRole("navigation", { name: "Primary" }));
    fireEvent.click(nav.getByRole("link", { name: "WAITLIST" }));
    await waitFor(() => expect(events()).toHaveLength(4));
    expect(events().slice(1)).toMatchObject([
      { event: "waitlist_registration_failed", properties: { reason: "invalid" } },
      { event: "waitlist_registration_failed", properties: { reason: "unavailable" } },
      { event: "waitlist_cta_clicked", properties: { placement: "navigation" } },
    ]);
    expect(JSON.stringify(events())).not.toMatch(/guest|example\.test|email|completed/i);
    expect(new Set(events().map((event) => event.distinct_id))).toEqual(
      new Set([view.distinct_id]),
    );
  });

  it("acknowledges signup without sending a completion event or form data", async () => {
    const intake = enableIntake();
    let confirm = () => {};
    intake.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          confirm = () => resolve(Response.json({ data: { accepted: true } }));
        }),
    );
    createAnalyticsPreferences().grant();
    await visit("/access?utm_source=github");
    await waitFor(() => expect(receive).toHaveBeenCalledTimes(1));
    submit("reader@example.test");
    expect(await screen.findByRole("button", { name: "Requesting…" })).toBeDisabled();
    expect(intake).toHaveBeenCalledWith(
      "/waitlist/signup",
      expect.objectContaining({
        method: "POST",
        credentials: "omit",
        mode: "same-origin",
        redirect: "error",
        referrerPolicy: "strict-origin",
        body: JSON.stringify({
          email: "reader@example.test",
          "cf-turnstile-response": "synthetic-challenge",
        }),
      }),
    );
    expect(receive).toHaveBeenCalledTimes(1);
    confirm();
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email address" })).toHaveValue("");
    expect(events().map(({ event }) => event)).toEqual(["marketing_page_viewed"]);
    expect(JSON.stringify(events())).not.toMatch(/reader|example\.test|email|challenge|turnstile/i);
  });

  it("accepts signups independently of analytics consent", async () => {
    const intake = enableIntake();
    intake.mockResolvedValue(Response.json({ data: { accepted: true } }));
    await visit("/access");
    fireEvent.click(await screen.findByRole("button", { name: "Reject analytics" }));
    submit("reader@example.test");
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument();
    expect(receive).not.toHaveBeenCalled();
  });

  it("shows specific feedback and reports only coarse failures on rejected or uncertain writes", async () => {
    const intake = enableIntake();
    intake
      .mockResolvedValueOnce(new Response(null, { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response("<html>SPA fallback</html>"))
      .mockResolvedValueOnce(Response.json({ data: { registered: true } }))
      .mockRejectedValueOnce(new Error("response lost"));
    createAnalyticsPreferences().grant();
    await visit("/access");
    await waitFor(() => expect(receive).toHaveBeenCalledTimes(1));
    const unavailable = /temporarily unavailable/i;
    const messages = [
      /valid email/i,
      /security check/i,
      /in a minute/i,
      ...Array(4).fill(unavailable),
    ];
    for (const message of messages) {
      submit("reader@example.test");
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
    }
    expect(
      events()
        .slice(1)
        .map(({ event, properties }) => [event, properties.reason]),
    ).toEqual(
      ["invalid", ...Array(6).fill("unavailable")].map((reason) => [
        "waitlist_registration_failed",
        reason,
      ]),
    );
    expect(JSON.stringify(events())).not.toMatch(
      /reader|example\.test|email|response lost|challenge|turnstile/i,
    );
  });

  it("counts each completed page once, excluding hash changes and legal routes", async () => {
    createAnalyticsPreferences().grant();
    const router = await visit("/");
    await waitFor(() => expect(receive).toHaveBeenCalledTimes(1));
    await act(() => router.navigate({ to: "/", hash: "developers" }));
    const nav = within(screen.getByRole("navigation", { name: "Primary" }));
    fireEvent.click(nav.getByRole("link", { name: /DOCS/ }));
    await waitFor(() => expect(events()).toHaveLength(3));
    expect(events()).toMatchObject([
      { event: "marketing_page_viewed", properties: { page: "home" } },
      { event: "marketing_navigation_clicked", properties: { target: "capabilities" } },
      { event: "marketing_page_viewed", properties: { page: "capabilities" } },
    ]);
    for (const to of ["/terms", "/privacy", "/cookies"] as const) {
      await act(() => router.navigate({ to }));
      submit("guest@example.test");
    }
    expect(receive).toHaveBeenCalledTimes(3);
    await act(() => router.navigate({ to: "/capabilities" }));
    expect(receive).toHaveBeenCalledTimes(4);
  });

  it("keeps analytics off when the browser cannot persist acceptance", async () => {
    await visit("/access");
    const accept = await screen.findByRole("button", { name: "Accept analytics" });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    fireEvent.click(accept);
    submit("guest@example.test");
    expect(screen.getByText(/Analytics is off/)).toBeInTheDocument();
    expect(receive).not.toHaveBeenCalled();
  });

  it("ends a visit on page hide and checks the saved choice on browser restore", async () => {
    const store = createAnalyticsPreferences();
    store.grant();
    receive.mockImplementation(() => new Promise(() => {}));
    await visit("/access");
    await waitFor(() => expect(receive).toHaveBeenCalledTimes(1));
    fireEvent(window, new Event("pagehide"));
    expect(receive.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    store.withdraw();
    fireEvent(window, new Event("pageshow"));
    submit("guest@example.test");
    expect(receive).toHaveBeenCalledTimes(1);
  });

  it("allows rejection, a later grant and immediate cancellation from the cookie page", async () => {
    receive.mockImplementation(() => new Promise(() => {}));
    const router = await visit("/access");
    fireEvent.click(await screen.findByRole("button", { name: "Reject analytics" }));
    submit("guest@example.test");
    fireEvent.click(screen.getByRole("link", { name: "COOKIES" }));
    fireEvent.click(await screen.findByRole("button", { name: "Accept analytics" }));
    expect(receive).not.toHaveBeenCalled();
    await act(() => router.navigate({ to: "/access" }));
    const signal = receive.mock.calls[0]?.[1]?.signal;
    expect(signal?.aborted).toBe(false);
    await act(() => router.navigate({ to: "/cookies" }));
    fireEvent.click(screen.getByRole("button", { name: "Withdraw consent" }));
    expect(signal?.aborted).toBe(true);
    await act(() => router.navigate({ to: "/access" }));
    expect(receive).toHaveBeenCalledTimes(1);
  });

  it("cancels an active request on cross-tab withdrawal and checks storage before each action", async () => {
    receive.mockImplementation(() => new Promise(() => {}));
    const store = createAnalyticsPreferences();
    store.grant();
    await visit("/access");
    await waitFor(() => expect(receive).toHaveBeenCalledTimes(1));
    store.withdraw();
    fireEvent(window, new StorageEvent("storage", { key: ANALYTICS_PREFERENCE_KEY }));
    expect(receive.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    store.grant();
    fireEvent(window, new StorageEvent("storage", { key: ANALYTICS_PREFERENCE_KEY }));
    expect(receive).toHaveBeenCalledTimes(2);
    expect(events()[0].distinct_id).not.toBe(events()[1].distinct_id);
    localStorage.clear();
    submit("guest@example.test");
    expect(receive.mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
    expect(receive).toHaveBeenCalledTimes(2);
  });

  it("emits marketing_docs_clicked only when an external VITE_DOCS_URL is configured", async () => {
    vi.stubEnv("VITE_DOCS_URL", "https://docs.sdr.example");
    createAnalyticsPreferences().grant();
    await visit("/");
    await waitFor(() => expect(events().map((e) => e.event)).toEqual(["marketing_page_viewed"]));
    const [docsLink] = screen.getAllByRole("link", { name: "DOCS ↗" });
    expect(docsLink).toHaveAttribute("href", "https://docs.sdr.example");
    if (docsLink) fireEvent.click(docsLink);
    await waitFor(() =>
      expect(events().map((e) => e.event)).toEqual([
        "marketing_page_viewed",
        "marketing_docs_clicked",
      ]),
    );
  });
});
