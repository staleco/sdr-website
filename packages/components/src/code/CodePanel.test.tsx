import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CodePanel, SecretReveal } from "../index";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function OneTimeKey() {
  const [secret, setSecret] = useState("sdr_test_example");
  return secret ? <SecretReveal secret={secret} onDismiss={() => setSecret("")} /> : null;
}

it("warns before dismissal and copies only on user request", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<OneTimeKey />);
  expect(screen.getByRole("status")).toHaveTextContent(/will not be shown again/i);
  expect(writeText).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Copy secret" }));
  expect(await screen.findByText("Copied to clipboard")).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith("sdr_test_example");
  fireEvent.click(screen.getByRole("button", { name: /saved this key/i }));
  expect(screen.queryByText("sdr_test_example")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("ignores a stale clipboard response after the displayed command changes", async () => {
  let finish = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const writeText = vi.fn().mockReturnValueOnce(pending);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const { rerender } = render(<CodePanel label="Example" code="sdr --help" />);
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("button")).toBeDisabled();
  rerender(<CodePanel label="Example" code="sdr --version" />);
  await act(async () => finish());
  expect(screen.queryByText(/copied/i)).toBeNull();
  expect(writeText).toHaveBeenCalledWith("sdr --help");
  expect(screen.getByRole("button")).toBeEnabled();
});

it("invokes onCopy only when clipboard copy succeeds", async () => {
  const onCopy = vi.fn();
  const writeText = vi
    .fn()
    .mockRejectedValueOnce(new Error("denied"))
    .mockResolvedValueOnce(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  render(<CodePanel label="CLI" code="sdr auth login" onCopy={onCopy} />);

  fireEvent.click(screen.getByRole("button"));
  expect(await screen.findByText(/Could not copy/)).toBeInTheDocument();
  expect(onCopy).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button"));
  expect(await screen.findByText("Copied to clipboard")).toBeInTheDocument();
  expect(onCopy).toHaveBeenCalledTimes(1);
});
