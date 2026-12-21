import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

const clerk = vi.hoisted(() => ({
  signedIn: false,
  SignIn: vi.fn((_props: unknown) => "Sign-in form"),
  SignUp: vi.fn((_props: unknown) => "Sign-up form"),
}));

vi.mock("@clerk/clerk-react", () => ({
  SignedIn: ({ children }: PropsWithChildren) => (clerk.signedIn ? children : null),
  SignedOut: ({ children }: PropsWithChildren) => (clerk.signedIn ? null : children),
  SignIn: clerk.SignIn,
  SignUp: clerk.SignUp,
  UserButton: () => <button type="button">Manage account</button>,
}));

const dashboard = "https://dashboard.sdr.example";
const admin = "https://admin.sdr.example";

async function renderPage(url: string) {
  vi.stubEnv("VITE_DASHBOARD_URL", dashboard);
  vi.stubEnv("VITE_ADMIN_URL", admin);
  const history = createMemoryHistory({ initialEntries: [url] });
  const router = createRouter({ routeTree, history });
  await router.load();
  // The server renderer canonicalizes validated search params before rendering the page.
  const result = router._serverResult;
  if (result?.type === "redirect") {
    const canonical = result.redirect.headers.get("Location");
    if (!canonical?.startsWith("/")) throw new Error("Expected a local redirect");
    history.replace(canonical);
    await router.load();
  }
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

afterEach(() => {
  clerk.signedIn = false;
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("accounts routes", () => {
  it("preserves a validated admin deep link when switching from sign-in to sign-up", async () => {
    const target = `${admin}/waitlist?page=2&filter=new#pending`;
    const query = new URLSearchParams({ redirect_url: target });
    const html = await renderPage(`/sign-in?${query}`);
    expect(html).toContain("Sign-in form");
    expect(clerk.SignIn.mock.calls[0]?.[0]).toMatchObject({
      forceRedirectUrl: target,
      signUpForceRedirectUrl: target,
      signUpUrl: `/sign-up?${query}`,
    });
  });

  it("overrides untrusted redirects for sign-up and the sign-in alternative", async () => {
    await renderPage("/sign-up?redirect_url=https://evil.example");
    expect(clerk.SignUp.mock.calls[0]?.[0]).toMatchObject({
      forceRedirectUrl: dashboard,
      signInForceRedirectUrl: dashboard,
      signInUrl: `/sign-in?${new URLSearchParams({ redirect_url: dashboard })}`,
    });
  });

  it("offers account controls and a safe continuation instead of a second sign-in", async () => {
    clerk.signedIn = true;
    const html = await renderPage("/sign-in?redirect_url=/settings");
    expect(html).toContain("Manage account");
    expect(html).toContain(`href="${dashboard}/settings"`);
    expect(html).not.toContain("Sign Up");
    expect(clerk.SignIn).not.toHaveBeenCalled();
  });

  it("discards duplicate redirect parameters rather than passing an array to Clerk", async () => {
    await renderPage("/sign-in?redirect_url=/settings&redirect_url=https://evil.example");
    expect(clerk.SignIn.mock.calls[0]?.[0]).toMatchObject({
      forceRedirectUrl: dashboard,
      signUpUrl: "/sign-up",
    });
  });
});
