import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CliCommandStrip } from "../index";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("reports a rejected clipboard write and lets the user retry the supplied command", async () => {
  const writeText = vi.fn().mockRejectedValueOnce(new Error("Denied")).mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<CliCommandStrip command="sdr --help" />);
  const copy = screen.getByRole("button", { name: "Copy CLI command" });
  fireEvent.click(copy);
  expect(await screen.findByText(/could not copy/i)).toBeInTheDocument();
  expect(copy).not.toHaveTextContent("OK");

  fireEvent.click(copy);
  expect(await screen.findByText(/copied CLI command/i)).toBeInTheDocument();
  expect(writeText).toHaveBeenLastCalledWith("sdr --help");
});
