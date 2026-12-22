import type { useUser } from "@clerk/clerk-react";
import type { Provider, ThemePreference } from "@staleco/sdr-components";
import { resolveDashboardUrl } from "../lib/redirect";

export type User = NonNullable<ReturnType<typeof useUser>["user"]>;
export type View =
  | "profile"
  | "security"
  | "providers"
  | "emails"
  | "sessions"
  | "mfa"
  | "password"
  | Provider;
export type Navigate = (view: View) => void;
export interface PageProps {
  user: User;
  go: Navigate;
}

function entry(value: unknown): View {
  switch (value) {
    case "security":
    case "providers":
    case "emails":
    case "sessions":
    case "mfa":
    case "password":
    case "google":
    case "github":
      return value;
    default:
      return "profile";
  }
}

export function parseSearch({ view, theme, linked }: Record<string, unknown>): {
  view: View;
  theme?: ThemePreference;
  linked?: Provider;
} {
  return {
    view: entry(view),
    theme: theme === "system" || theme === "dark" || theme === "light" ? theme : undefined,
    linked: linked === "google" || linked === "github" ? linked : undefined,
  };
}

export function settingsUrl() {
  const base = resolveDashboardUrl();
  return base ? `${base}/settings` : undefined;
}
