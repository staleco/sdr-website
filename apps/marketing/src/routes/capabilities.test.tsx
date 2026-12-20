import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CapabilitiesPage } from "./capabilities";

describe("CapabilitiesPage", () => {
  it("renders HTTP API, CLI, and MCP capability sections with synthetic examples", () => {
    render(<CapabilitiesPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /one decision-oriented catalog, three ways to query it/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Authenticated HTTP API" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Offline-First Go + Charm CLI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Scoped MCP Server" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to mint scoped keys/i })).toHaveAttribute(
      "href",
      "http://localhost:5174/sign-in",
    );
  });
});
