import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

const clerk = vi.hoisted(() => ({
  signedIn: false,
  userId: "user_test",
  password: false,
  verified: true,
  SignIn: vi.fn((_props: unknown) => "Sign-in form"),
  SignUp: vi.fn((_props: unknown) => "Sign-up form"),
}));

vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: clerk.signedIn,
    userId: "user_test",
    sessionId: "current",
  }),
  useClerk: () => ({ signOut: vi.fn() }),
  useReverification: (fn: unknown) => fn,
  useUser: () => ({
    user: clerk.signedIn
      ? {
          id: clerk.userId,
          fullName: "Synthetic User",
          passwordEnabled: clerk.password,
          primaryEmailAddress: {
            emailAddress: "person@example.com",
            verification: { status: clerk.verified ? "verified" : "unverified" },
          },
          externalAccounts: [
            {
              provider: "github",
              providerTitle: () => "GitHub",
              accountIdentifier: () => "synthetic",
              verification: { status: "verified" },
            },
          ],
        }
      : null,
  }),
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
  clerk.userId = "user_test";
  clerk.password = false;
  clerk.verified = true;
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("accounts routes", () => {
  it("requires a matching authenticated identity before revealing account details", async () => {
    const html = await renderPage("/manage?view=security&redirect_url=https://evil.example");
    expect(html).toContain("Sign in to manage your account");
    expect(html).toContain(
      `/sign-in?${new URLSearchParams({ redirect_url: `${dashboard}/settings` })}`,
    );
    clerk.signedIn = true;
    clerk.userId = "other";
    const switched = await renderPage("/manage");
    expect(switched).toContain("Loading account");
    expect(switched).not.toContain("person@example.com");
  });

  it("ignores unrecognized or repeated views and binds return links to Settings", async () => {
    clerk.signedIn = true;
    const html = await renderPage(`/manage?view=google&view=github&redirect_url=${admin}`);
    expect(html).toContain("Edit profile");
    expect(html).toContain(`href="${dashboard}/settings"`);
    expect(html).not.toContain(admin);
  });

  it.each([
    [false, true, true],
    [true, false, true],
    [true, true, false],
  ])(
    "checks the remaining sign-in method (password %s, verified %s)",
    async (password, verified, blocked) => {
      Object.assign(clerk, { signedIn: true, password, verified });
      const html = await renderPage("/manage?view=github");
      expect(html).toContain("Disconnect GitHub?");
      expect(/<button [^>]*disabled[^>]*>Disconnect GitHub/.test(html)).toBe(blocked);
    },
  );

  it("checks Clerk state before accepting a claimed OAuth completion", async () => {
    clerk.signedIn = true;
    const failed = await renderPage("/manage?view=providers&linked=google");
    expect(failed).toContain("Authorization was not completed");
    const success = await renderPage("/manage?view=providers&linked=github");
    expect(success).toContain("GitHub is connected");
  });
  it("keeps the approved destination on both actions and off the SDR brand link", async () => {
    vi.stubEnv("VITE_MARKETING_URL", "https://sdr.example");
    const query = new URLSearchParams({ redirect_url: `${admin}/waitlist?filter=new#pending` });
    const html = await renderPage(`/?${query}`);
    expect(html).toContain(`href="/sign-in?${query}"`);
    expect(html).toContain(`href="/sign-up?${query}"`);
    expect(html).toMatch(/<a [^>]*href="https:\/\/sdr\.example\/"><img [^>]*>SDR<\/a>/);
    expect(html).not.toContain(`href="/?${query}"`);
  });

  it("keeps public navigation separate from authentication destinations", async () => {
    const marketing = "https://sdr.example";
    vi.stubEnv("VITE_MARKETING_URL", marketing);
    vi.stubEnv("VITE_PRIVACY_URL", `${marketing}/privacy`);
    vi.stubEnv("VITE_TERMS_URL", "javascript:void(0)");
    const html = await renderPage(`/?redirect_url=${marketing}/privacy`);
    expect(html).toContain(`href="${marketing}/"`);
    expect(html).toContain(`href="${marketing}/privacy"`);
    expect(html).not.toContain("Terms");
    expect(html).toContain(`href="/sign-in?${new URLSearchParams({ redirect_url: dashboard })}"`);
  });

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

  it.each([
    [`${dashboard}/`, `${dashboard}/`],
    [`${dashboard}/settings`, `${dashboard}/settings`],
    [`${dashboard}/keys`, `${dashboard}/keys`],
    [`${dashboard}/usage`, `${dashboard}/usage`],
    [`${admin}/`, `${admin}/`],
    [`${admin}/waitlist`, `${admin}/waitlist`],
  ])(
    "preserves approved table destination %s across sign-in and sign-up",
    async (target, expected) => {
      const query = new URLSearchParams({ redirect_url: target });
      await renderPage(`/sign-in?${query}`);
      expect(clerk.SignIn.mock.calls[0]?.[0]).toMatchObject({
        forceRedirectUrl: expected,
        signUpForceRedirectUrl: expected,
        signUpUrl: `/sign-up?${query}`,
      });
      await renderPage(`/sign-up?${query}`);
      expect(clerk.SignUp.mock.calls[0]?.[0]).toMatchObject({
        forceRedirectUrl: expected,
        signInForceRedirectUrl: expected,
        signInUrl: `/sign-in?${query}`,
      });
    },
  );

  it.each([
    "//evil.example",
    "\\\\evil.example",
    "https://evil.example/keys",
    "javascript:alert(1)",
  ])("falls back to Dashboard on invalid or unknown origin %s", async (badTarget) => {
    const query = new URLSearchParams({ redirect_url: badTarget });
    await renderPage(`/sign-in?${query}`);
    expect(clerk.SignIn.mock.calls[0]?.[0]).toMatchObject({
      forceRedirectUrl: dashboard,
      signUpForceRedirectUrl: dashboard,
      signUpUrl: `/sign-up?${new URLSearchParams({ redirect_url: dashboard })}`,
    });
  });
});
