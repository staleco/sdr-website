import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroSection, ShowcaseSection, SiteFooter, SiteHeader } from "./index";

describe("standalone marketing components", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-theme");
    localStorage.clear();
  });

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
    // jsdom exposes the dialog element but lacks its native modal methods.
    const dialog = screen.getByRole("dialog", { hidden: true });
    Object.assign(dialog, {
      showModal: () => dialog.setAttribute("open", ""),
      close: () => dialog.removeAttribute("open"),
    });
    const trigger = screen.getByRole("button", { name: /menu/i });
    fireEvent.click(trigger);
    const drawer = screen.getByRole("dialog", { name: /mobile navigation/i });
    expect(within(drawer).getByRole("link", { name: "Join Waitlist" })).toHaveAttribute(
      "href",
      "/#waitlist",
    );
    expect(within(drawer).getByRole("link", { name: /SIGN IN/ })).toHaveAttribute(
      "href",
      "https://accounts.example.com/sign-in",
    );
    fireEvent.click(within(drawer).getByRole("button", { name: /switch to paper light/i }));
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    fireEvent.click(within(drawer).getByRole("button", { name: /close/i }));
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: /switch to obsidian dark/i })).toBeInTheDocument();
  });

  it("prevents repeat submissions while requesting verification and after acknowledgement", () => {
    const props = {
      signInHref: "/sign-in",
      email: "reader@example.com",
      onEmailChange: vi.fn(),
      onSubmit: vi.fn(),
    };
    const { rerender } = render(<SiteFooter {...props} status="idle" />);
    expect(screen.getByRole("link", { name: "PRIVACY" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "TERMS" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "COOKIES" })).toHaveAttribute("href", "/cookies");
    const input = screen.getByRole("textbox", { name: "Email address" });
    expect(input).toHaveAttribute("placeholder", "YOU@EXAMPLE.COM");
    fireEvent.click(screen.getByRole("button", { name: "Join Waitlist" }));
    expect(props.onSubmit).toHaveBeenCalledOnce();

    rerender(<SiteFooter {...props} status="submitting" />);
    expect(screen.getByRole("status")).toHaveTextContent("Requesting a verification email");
    expect(screen.getByRole("button", { name: "Requesting…" })).toBeDisabled();
    expect(input).toHaveAttribute("readonly");
    fireEvent.submit(input);

    rerender(<SiteFooter {...props} status="submitted" />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Check your inbox. Confirm your email to join the waitlist.",
    );
    expect(screen.getByRole("button", { name: "Requested" })).toBeDisabled();
    fireEvent.submit(input);
    expect(props.onSubmit).toHaveBeenCalledOnce();
  });

  it("keeps footer navigation without a second waitlist form on private link pages", () => {
    render(<SiteFooter signInHref="/sign-in" hideSignup />);
    expect(screen.getByRole("link", { name: "PRIVACY" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "SIGN IN" })).toHaveAttribute("href", "/sign-in");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.getElementById("waitlist")).toBeNull();
  });

  it("keeps focus on the footer control when pausing and resuming motion", () => {
    render(<SiteFooter hideSignup />);
    const control = screen.getByRole("button", { name: "Pause footer animation" });
    control.focus();
    fireEvent.click(control);
    expect(screen.getByRole("button", { name: "Resume footer animation" })).toHaveFocus();
    fireEvent.click(control);
    expect(screen.getByRole("button", { name: "Pause footer animation" })).toHaveFocus();
  });

  it("omits playback controls when the footer is static for reduced motion", () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal("matchMedia", () => media);
    render(<SiteFooter hideSignup />);
    expect(screen.queryByRole("button", { name: /footer animation/i })).toBeNull();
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

  it("wires optional external Docs handoff links in header and footer without breaking fallback", () => {
    const onDocsClick = vi.fn();
    render(
      <>
        <SiteHeader docsHref="https://docs.sdr.example" onDocsClick={onDocsClick} />
        <SiteFooter hideSignup docsHref="https://docs.sdr.example" onDocsClick={onDocsClick} />
      </>,
    );
    const docsLinks = screen.getAllByRole("link", { name: "DOCS ↗" });
    expect(docsLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of docsLinks) {
      expect(link).toHaveAttribute("href", "https://docs.sdr.example");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    const [firstLink] = docsLinks;
    expect(firstLink).toBeDefined();
    if (firstLink) fireEvent.click(firstLink);
    expect(onDocsClick).toHaveBeenCalledTimes(1);
  });
});
