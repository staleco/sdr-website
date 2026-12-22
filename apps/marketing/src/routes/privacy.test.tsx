import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ANALYTICS_PREFERENCE_KEY } from "../lib/analytics/preferences";
import { routeTree } from "../routeTree.gen";

async function visit(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree, history });
  render(<RouterProvider router={router} />);
  return within(await screen.findByRole("article"));
}

describe("waitlist policies", () => {
  afterEach(() => localStorage.clear());

  it.each([
    ["/privacy", "Privacy Policy", "Joining the waitlist"],
    ["/terms", "Terms of Service", "Waitlist registration"],
    ["/cookies", "Cookie Policy", "Managing site data"],
  ])("serves %s with waitlist copy and no consent prompt", async (path, title, topic) => {
    localStorage.setItem(ANALYTICS_PREFERENCE_KEY, "legacy");
    const article = await visit(path);
    expect(article.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    const heading = article.getByRole("heading", { level: 2, name: topic });
    const nav = article.getByRole("navigation", { name: "On this page" });
    const link = within(nav).getAllByRole("link", { name: topic })[0];
    expect(link).toHaveAttribute("href", `#${heading.id}`);
    expect(article.queryByText(/API keys|Clerk|dashboard/i)).toBeNull();
    expect(screen.queryByRole("heading", { name: /allow optional analytics/i })).toBeNull();
    expect(article.queryByRole("button")).toBeNull();
    expect(article.queryByText(/reply to/i)).toBeNull();
    for (const link of article.getAllByRole("link", { name: "support@sdr.staleco.com" })) {
      expect(link).toHaveAttribute("href", "mailto:support@sdr.staleco.com");
    }
    if (path !== "/cookies") {
      expect(article.getByRole("link", { name: "hello@sdr.staleco.com" })).toHaveAttribute(
        "href",
        "mailto:hello@sdr.staleco.com",
      );
    }
    expect(localStorage.getItem(ANALYTICS_PREFERENCE_KEY)).toBe("legacy");
  });

  it("navigates between the published policies and describes the actual browser preference", async () => {
    const article = await visit("/privacy");
    expect(article.getByText(/we store the email address you submit/i)).toBeInTheDocument();
    expect(article.getByText(/verification links expire 24 hours/i)).toBeInTheDocument();
    expect(article.getByText(/seven days after your last accepted request/i)).toBeInTheDocument();
    const nav = article.getByRole("navigation", { name: "Legal" });
    fireEvent.click(within(nav).getByRole("link", { name: "Cookies" }));
    expect(await screen.findByRole("heading", { name: "Cookie Policy" })).toBeInTheDocument();
    expect(screen.getByText(/sdr-theme/)).toBeInTheDocument();
    expect(screen.getByText(/we do not use analytics cookies/i)).toBeInTheDocument();
    expect(screen.getByText(/up to 90 days/i)).toBeInTheDocument();
  });
});
