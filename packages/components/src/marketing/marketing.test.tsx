import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HeroSection, ShowcaseSection, SiteHeader } from "./index";

describe("standalone marketing components", () => {
  afterEach(cleanup);

  it("supports native navigation without a router and uses the supplied account URL", () => {
    render(
      <>
        <SiteHeader signInHref="https://accounts.example.com/sign-in" />
        <ShowcaseSection />
      </>,
    );
    expect(screen.getByRole("link", { name: "SIGN IN" })).toHaveAttribute(
      "href",
      "https://accounts.example.com/sign-in",
    );
    expect(screen.getByRole("link", { name: /explore system design docs/i })).toHaveAttribute(
      "href",
      "/capabilities",
    );
    fireEvent.click(screen.getByRole("button", { name: /menu/i }));
    const drawer = screen.getByRole("dialog", { name: /mobile navigation/i });
    expect(within(drawer).getByRole("link", { name: "Join Waitlist" })).toHaveAttribute(
      "href",
      "/#waitlist",
    );
  });

  it("replaces the bundled illustration with an optional hero video", () => {
    const { container, rerender } = render(<HeroSection />);
    expect(screen.getByRole("img", { name: /studio illustration/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Join Waitlist" })).toHaveAttribute(
      "href",
      "#waitlist",
    );
    rerender(<HeroSection videoSrc="/demo.mp4" />);
    expect(screen.queryByRole("img", { name: /studio illustration/i })).not.toBeInTheDocument();
    expect(container.querySelector("video")).toHaveAttribute("src", "/demo.mp4");
  });
});
