// @vitest-environment jsdom
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeTree } from "../routeTree.gen";

const clerk = vi.hoisted(() => ({
  sessionId: "current",
  verify: vi.fn(),
  update: vi.fn(),
  setProfileImage: vi.fn(),
  updatePassword: vi.fn(),
  createEmailAddress: vi.fn(),
  createTOTP: vi.fn(),
  verifyTOTP: vi.fn(),
  revoke: vi.fn(),
  getSessions: vi.fn(),
}));
vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => ({
    isLoaded: true,
    isSignedIn: true,
    userId: "user_test",
    sessionId: clerk.sessionId,
  }),
  useUser: () => ({ user }),
  useClerk: () => ({}),
  useReverification:
    (handler: (fn: () => Promise<void>) => Promise<void>) => (fn: () => Promise<void>) => {
      clerk.verify();
      return handler(fn);
    },
}));

const primary = {
  id: "primary",
  emailAddress: "profile@example.com",
  verification: { status: "verified" },
  linkedTo: [],
};
const user = {
  ...clerk,
  id: "user_test",
  firstName: "Test",
  lastName: "Developer",
  passwordEnabled: true,
  primaryEmailAddressId: primary.id,
  primaryEmailAddress: primary,
  emailAddresses: [primary],
  externalAccounts: [] as {
    provider: string;
    verification: { status: string };
    providerTitle: () => string;
    accountIdentifier: () => string;
  }[],
};

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubEnv("VITE_DASHBOARD_URL", "https://dashboard.example.com");
  clerk.sessionId = "current";
  user.emailAddresses = [primary];
  user.externalAccounts = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

async function open(view: string) {
  const history = createMemoryHistory({ initialEntries: [`/manage?view=${view}`] });
  const router = createRouter({ routeTree, history });
  await router.load();
  return render(<RouterProvider router={router} />);
}

async function click(label: string) {
  const button = await screen.findByRole("button", { name: label });
  await act(async () => {
    fireEvent.click(button);
  });
}

async function enter(label: string, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}

it("shows the edited profile guidance only while a name differs and returns to Settings", async () => {
  await open("profile");
  await enter("First name", "Jamie");
  expect(document.body.textContent).toContain("Save your changes");
  await enter("First name", "Test");
  expect(document.body.textContent).not.toContain("Save your changes");
  expect(screen.getByRole("link", { name: "Back to Settings" }).getAttribute("href")).toBe(
    "https://dashboard.example.com/settings",
  );
});

it("shows a verified provider return once and allows subsequent management", async () => {
  user.externalAccounts.push({
    provider: "github",
    verification: { status: "verified" },
    providerTitle: () => "GitHub",
    accountIdentifier: () => "test-user",
  });
  await open("providers&linked=github");
  expect(screen.getByRole("heading").textContent).toBe("Account connected");
  await click("Edit profile");
  await click("Manage connected accounts");
  expect(document.activeElement).toBe(screen.getByRole("heading"));
  expect(screen.getByRole("heading").textContent).toBe("Connected accounts");
  await click("Disconnect GitHub");
  expect(screen.getByRole("heading").textContent).toBe("Disconnect GitHub?");
});

it("does not show a success panel for an unverified provider callback", async () => {
  await open("providers&linked=github");
  expect(screen.getByRole("alert").textContent).toContain("Authorization was not completed");
  expect(screen.getByRole("button", { name: "Connect GitHub" })).toBeTruthy();
});

it("rejects unsupported images and releases the preview after an explicit upload", async () => {
  const release = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:test";
      static revokeObjectURL = release;
    },
  );
  await open("profile");
  await click("Change");
  const input = screen.getByLabelText("Profile picture file");
  fireEvent.change(input, {
    target: { files: [new File(["test"], "photo.svg", { type: "image/svg+xml" })] },
  });
  expect(screen.getByRole("alert").textContent).toContain("JPG or PNG");
  const file = new File(["test"], "photo.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  expect(clerk.setProfileImage).not.toHaveBeenCalled();
  await click("Save picture");
  expect(clerk.setProfileImage).toHaveBeenCalledWith({ file });
  expect(release).toHaveBeenCalledWith("blob:test");
});

it("does not submit a mismatched password or retain a password after success", async () => {
  await open("password");
  await enter("Current password", "synthetic-old");
  await enter("New password", "synthetic-new");
  await enter("Confirm new password", "mismatch");
  await click("Save password");
  expect(clerk.updatePassword).not.toHaveBeenCalled();
  await enter("Confirm new password", "synthetic-new");
  await click("Save password");
  expect(clerk.updatePassword).toHaveBeenCalledWith({
    currentPassword: "synthetic-old",
    newPassword: "synthetic-new",
  });
  expect(clerk.verify).toHaveBeenCalledTimes(1);
  expect(document.querySelector("input")).toBeNull();
});

it("requires verified ownership and confirmation before switching the primary email", async () => {
  const secondary = {
    ...primary,
    id: "new",
    emailAddress: "new@example.com",
    verification: { status: "unverified" },
    prepareVerification: vi.fn(),
    attemptVerification: vi.fn(),
  };
  clerk.createEmailAddress.mockImplementation(async () => {
    user.emailAddresses.push(secondary);
    return secondary;
  });
  secondary.attemptVerification.mockResolvedValue(secondary);
  await open("emails");
  await click("Add email address");
  await enter("New email address", secondary.emailAddress);
  await click("Send code");
  expect(secondary.prepareVerification).toHaveBeenCalledWith({ strategy: "email_code" });
  await enter("Digit 1 of 6", "123");
  await click("Resend code");
  expect(screen.getByRole("heading").textContent).toBe("New code sent");
  expect(screen.getByLabelText<HTMLInputElement>("Digit 1 of 6").value).toBe("");
  expect(screen.queryByRole("button", { name: "Resend code" })).toBeNull();
  await enter("Digit 1 of 6", "123456");
  await click("Verify email");
  expect(document.querySelector('[role="alert"]')).toBeTruthy();
  expect(screen.getByRole("button", { name: "Resend code" })).toBeTruthy();
  secondary.verification.status = "verified";
  await click("Verify email");
  await click("Make primary");
  expect(clerk.update).not.toHaveBeenCalled();
  await click("Confirm change");
  expect(clerk.update).toHaveBeenCalledWith({ primaryEmailAddressId: "new" });
  expect(screen.getByText("Primary").parentElement?.textContent).toContain(secondary.emailAddress);
  expect(screen.getByRole("group", { name: "Primary email changed" }).textContent).toContain(
    primary.emailAddress,
  );
});

it("keeps the current device signed in and retries failed revocation without exposing errors", async () => {
  const current = {
    id: "current",
    status: "active",
    lastActiveAt: new Date(0),
    latestActivity: { browserName: "Current" },
  };
  const other = {
    ...current,
    id: "other",
    latestActivity: { browserName: "Other" },
    revoke: clerk.revoke,
  };
  clerk.getSessions.mockResolvedValueOnce([current, other]).mockResolvedValueOnce([current]);
  clerk.revoke
    .mockRejectedValueOnce(new Error("sensitive test error"))
    .mockResolvedValueOnce(undefined);
  await open("sessions");
  expect(document.querySelector('[aria-label="Revoke Current"]')).toBeNull();
  await click("Revoke Other");
  expect(screen.getByRole("heading").textContent).toBe("Revoke Other session?");
  expect(clerk.revoke).not.toHaveBeenCalled();
  await click("Revoke session");
  expect(document.querySelector('[role="alert"]')?.textContent).toContain("Could not revoke");
  expect(document.body.textContent).not.toContain("sensitive test error");
  await click("Revoke session");
  expect(document.body.textContent).toContain("only on this device");
});

it("identifies the revoked CLI and counts the sessions returned by Clerk", async () => {
  const device = { status: "active", lastActiveAt: new Date(0), revoke: clerk.revoke };
  const current = { ...device, id: "current" };
  const safari = { ...device, id: "safari", latestActivity: { browserName: "Safari" } };
  const cli = { ...device, id: "cli", latestActivity: { browserName: "SDR CLI" } };
  clerk.getSessions
    .mockResolvedValueOnce([current, safari, cli])
    .mockResolvedValueOnce([current, safari, { ...cli, status: "ended" }]);
  await open("sessions");
  await click("Revoke SDR CLI");
  expect(screen.getByRole("heading").textContent).toBe("Revoke CLI session?");
  await click("Revoke session");
  expect(screen.getByRole("heading").textContent).toBe("CLI session revoked");
  expect(document.body.textContent).toContain("Two sessions are still active.");
  expect(screen.getByRole("button", { name: "Revoke Safari" })).toBeTruthy();
});

it("clears authenticator enrollment and recovery material when leaving the document", async () => {
  clerk.createTOTP.mockResolvedValue({ secret: "synthetic-setup" });
  clerk.verifyTOTP.mockResolvedValue({ verified: true, backupCodes: ["synthetic-recovery"] });
  await open("mfa");
  await click("Set up authenticator");
  await enter("Digit 1 of 6", "123456");
  await click("Verify and enable");
  expect(document.body.textContent).toContain("synthetic-recovery");
  expect(document.querySelector("input[readonly]")).toBeNull();
  await act(async () => {
    window.dispatchEvent(new Event("pagehide"));
  });
  expect(document.body.textContent).not.toContain("synthetic-recovery");
  expect(JSON.stringify(localStorage)).not.toContain("synthetic");
});
