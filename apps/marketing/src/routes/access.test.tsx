import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildAccountsHref } from "../lib/accounts-url";
import { AccessPage } from "./access";

describe("AccessPage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("explains account-gated onboarding, security guarantees, and links to accounts portal", () => {
    render(<AccessPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /account-gated access built for clean key hygiene/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/one-time secret reveal/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to accounts/i })).toHaveAttribute(
      "href",
      "http://localhost:5174/sign-in",
    );
  });

  it("omits sign-in links in production when Accounts is unconfigured or unsafe", () => {
    vi.stubEnv("DEV", false);
    for (const value of [
      undefined,
      "",
      "http://accounts.example",
      "https://accounts.localhost",
      "https://user@accounts.example",
    ]) {
      expect(buildAccountsHref("/sign-in", value)).toBeUndefined();
    }
    vi.stubEnv("VITE_ACCOUNTS_URL", "");
    render(<AccessPage />);
    expect(screen.queryByRole("link", { name: /sign in to accounts/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /open accounts overview/i })).toBeNull();

    expect(buildAccountsHref("/sign-in", "https://accounts.staging.sdr.staleco.com/")).toBe(
      "https://accounts.staging.sdr.staleco.com/sign-in",
    );
  });
});
