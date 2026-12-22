import { describe, expect, it, vi } from "vitest";
import { readMarketingAction } from "./events";

const view = { name: "marketing_page_viewed", page: "home" };

describe("marketing action boundary", () => {
  it.each([
    ["/", "home"],
    ["/capabilities", "capabilities"],
    ["/access", "access"],
  ])("accepts only the page matching %s", (pathname, page) => {
    const action = { name: "marketing_docs_clicked", page };
    expect(readMarketingAction(action, pathname)).toEqual(action);
    expect(readMarketingAction({ ...view, page }, pathname)).toEqual({ ...view, page });
  });

  it.each([
    "/sign-up",
    "/sign-in",
    "/admin",
    "/privacy",
    "/cookies",
    "/terms",
    "/verify",
    "/acceptable-use",
    "/access/private",
    "/#waitlist",
    "/?redirect_url=example",
    "https://sdr.example/",
  ])("does not accept a home event from %s", (pathname) => {
    expect(readMarketingAction(view, pathname)).toBeUndefined();
  });

  it("rejects unknown, mismatched or excessive fields instead of forwarding them", () => {
    for (const input of [
      undefined,
      null,
      [view],
      Object.create(view),
      { name: "quick_connect_viewed", page: "home" },
      { name: "experiment_exposed", page: "home" },
      { ...view, page: "access" },
      { ...view, page: "home?token=example" },
      { ...view, email: "developer@example.test" },
      { ...view, properties: { key: "sdr_test_key_alpha" } },
      { ...view, session_id: "synthetic" },
      { ...view, schema_version: 2 },
      { ...view, source: "dashboard" },
      { ...view, name: "marketing_navigation_clicked", target: "sign-in" },
      { ...view, name: "waitlist_cta_clicked", placement: "guest@example.test" },
      { ...view, name: "waitlist_registration_failed", reason: "duplicate" },
      { ...view, name: "waitlist_registration_failed" },
      { ...view, name: "waitlist_registration_completed" },
      { ...view, name: "waitlist_registration_completed", email: "guest@example.test" },
      Object.defineProperty({ ...view }, "prompt", { value: "synthetic" }),
      { ...view, [Symbol("extra")]: true },
    ]) {
      expect(readMarketingAction(input, "/")).toBeUndefined();
    }
  });

  it("only accepts a bare completion event on the verification route", () => {
    const completed = { page: "verify", name: "waitlist_registration_completed" };
    expect(readMarketingAction(completed, "/verify")).toEqual(completed);
    expect(readMarketingAction({ ...completed, token: "synthetic" }, "/verify")).toBeUndefined();
    expect(readMarketingAction({ ...view, page: "verify" }, "/verify")).toBeUndefined();
    expect(readMarketingAction(completed, "/unsubscribe")).toBeUndefined();
  });

  it("does not run accessors or retain a reference to the original event", () => {
    const get = vi.fn(() => "home");
    const accessor = Object.defineProperty({ ...view }, "page", { get });
    expect(readMarketingAction(accessor, "/")).toBeUndefined();
    expect(get).not.toHaveBeenCalled();

    const input = { ...view };
    const action = readMarketingAction(input, "/");
    input.page = "unexpected";
    expect(action).toEqual(view);
  });
});
