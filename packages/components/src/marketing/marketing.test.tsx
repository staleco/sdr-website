import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroSection, ShowcaseSection, SiteFooter, SiteHeader } from "./index";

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
    expect(screen.getByRole("link", { name: /explore sdr capabilities/i })).toHaveAttribute(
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

  it("prevents repeat submissions during signup and after confirmation", () => {
    const props = {
      signInHref: "/sign-in",
      email: "reader@example.com",
      onEmailChange: vi.fn(),
      onSubmit: vi.fn(),
    };
    const { rerender } = render(<SiteFooter {...props} status="idle" />);
    const input = screen.getByRole("textbox", { name: "Email address" });
    expect(input).toHaveAttribute("placeholder", "YOU@EXAMPLE.COM");
    fireEvent.click(screen.getByRole("button", { name: "Join Waitlist" }));
    expect(props.onSubmit).toHaveBeenCalledOnce();

    rerender(<SiteFooter {...props} status="submitting" />);
    expect(screen.getByRole("status")).toHaveTextContent("Adding you to the waitlist");
    expect(screen.getByRole("button", { name: "Joining…" })).toBeDisabled();
    expect(input).toHaveAttribute("readonly");
    fireEvent.submit(input);

    rerender(<SiteFooter {...props} status="submitted" />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "You're on the waitlist. We'll notify you when SDR is available.",
    );
    expect(screen.getByRole("button", { name: "Joined" })).toBeDisabled();
    fireEvent.submit(input);
    expect(props.onSubmit).toHaveBeenCalledOnce();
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
