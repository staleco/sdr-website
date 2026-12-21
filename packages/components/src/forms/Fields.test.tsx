import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  PasswordField,
  PermissionOption,
  ProviderButton,
  TextField,
  VerificationCode,
} from "../index";

afterEach(cleanup);

it("connects validation messages without dropping caller descriptions", () => {
  render(
    <>
      <p id="help">Work address</p>
      <TextField type="email" label="Email" aria-describedby="help" error="Check the domain" />
    </>,
  );
  const email = screen.getByRole("textbox", { name: "Email" });
  expect(email).toBeInvalid();
  expect(email).toHaveAccessibleDescription("Work address Check the domain");
});

it("keeps the password and its error through both visibility states and conceals on disable", () => {
  const field = (disabled = false) => (
    <PasswordField
      label="Password"
      defaultValue="Example only"
      error="Try again"
      disabled={disabled}
    />
  );
  const { rerender } = render(field());
  const password = screen.getByLabelText("Password");
  const toggle = screen.getByRole("button", { name: "Show password" });
  fireEvent.click(toggle);
  expect(password).toHaveAttribute("type", "text");
  expect(password).toHaveAccessibleDescription("Try again");
  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveAttribute("type", "password");
  expect(password).toHaveValue("Example only");
  fireEvent.click(toggle);
  rerender(field(true));
  expect(toggle).toBeDisabled();
  expect(password).toHaveAttribute("type", "password");
  rerender(field());
  expect(password).toHaveAttribute("type", "password");
});

function CodeForm() {
  const [value, setValue] = useState("");
  return (
    <form aria-label="Verify">
      <VerificationCode value={value} onChange={setValue} name="code" />
    </form>
  );
}

it("supports OTP paste, leading zeros, keyboard corrections and a single submitted value", () => {
  render(<CodeForm />);
  const digit = (index: number) => screen.getByRole("textbox", { name: `Digit ${index} of 6` });
  fireEvent.keyDown(digit(1), { key: "1" });
  expect(digit(2)).toHaveFocus();
  fireEvent.keyDown(digit(2), { key: "Backspace" });
  expect(digit(1)).toHaveFocus();
  expect(digit(1)).toHaveValue("");
  fireEvent.paste(digit(1), { clipboardData: { getData: () => "012-345" } });
  expect(digit(6)).toHaveFocus();
  fireEvent.keyDown(digit(6), { key: "ArrowLeft" });
  expect(digit(5)).toHaveFocus();
  fireEvent.keyDown(digit(5), { key: "9" });
  expect(screen.getByRole("form")).toHaveFormValues({ code: "012395" });
});

it("blocks provider retries during connection and keeps disabled choices inactive", () => {
  const click = vi.fn();
  render(
    <>
      <ProviderButton provider="github" loading onClick={click} />
      <PermissionOption disabled label="Read" description="View records" onChange={click} />
    </>,
  );
  const provider = screen.getByRole("button", { name: /connecting to github/i });
  expect(provider).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: /read/i })).toBeDisabled();
  fireEvent.click(provider);
  expect(click).not.toHaveBeenCalled();
});
