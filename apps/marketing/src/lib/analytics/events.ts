import type { SignupResult } from "../waitlist";

export type MarketingPage = "home" | "capabilities" | "access";

export type Interaction =
  | { name: "marketing_page_viewed" | "marketing_docs_clicked" | "waitlist_registration_completed" }
  | {
      name: "marketing_navigation_clicked";
      target: "home" | "developers" | "agents" | "capabilities";
    }
  | { name: "waitlist_cta_clicked"; placement: "hero" | "navigation" }
  | { name: "waitlist_registration_failed"; reason: "invalid" | "unavailable" };

export type MarketingAction = Interaction & { readonly page: MarketingPage };

export function registrationAction(status: SignupResult): Interaction {
  if (status === "submitted") return { name: "waitlist_registration_completed" };
  const reason = status === "error" ? "invalid" : "unavailable";
  return { name: "waitlist_registration_failed", reason };
}

export type MarketingEvent = MarketingAction & {
  readonly schema_version: 2;
  readonly source: "marketing";
  readonly occurred_at: string;
  readonly session_id: string;
};

export function marketingPage(pathname: string): MarketingPage | undefined {
  switch (pathname) {
    case "/":
      return "home";
    case "/capabilities":
      return "capabilities";
    case "/access":
      return "access";
    default:
      return undefined;
  }
}

function readInteraction(input: object): Interaction | undefined {
  const field = (key: string): unknown => Object.getOwnPropertyDescriptor(input, key)?.value;
  const name = field("name");
  const count = Reflect.ownKeys(input).length;
  if (count === 2) {
    if (
      name === "marketing_page_viewed" ||
      name === "marketing_docs_clicked" ||
      name === "waitlist_registration_completed"
    ) {
      return { name };
    }
  }
  if (count !== 3) return;
  if (name === "marketing_navigation_clicked") {
    const target = field("target");
    if (
      target === "home" ||
      target === "developers" ||
      target === "agents" ||
      target === "capabilities"
    ) {
      return { name, target };
    }
  }
  if (name === "waitlist_cta_clicked") {
    const placement = field("placement");
    if (placement === "hero" || placement === "navigation") return { name, placement };
  }
  if (name === "waitlist_registration_failed") {
    const reason = field("reason");
    if (reason === "invalid" || reason === "unavailable") return { name, reason };
  }
}

// Rebuild from own data properties. No getters, arbitrary fields or caller-supplied metadata.
export function readMarketingAction(input: unknown, pathname: string): MarketingAction | undefined {
  const page = marketingPage(pathname);
  if (!page || !input || typeof input !== "object") {
    return undefined;
  }

  if (Object.getPrototypeOf(input) !== Object.prototype) return;
  const requestedPage: unknown = Object.getOwnPropertyDescriptor(input, "page")?.value;
  if (requestedPage !== page) return;
  const interaction = readInteraction(input);
  if (interaction) return { ...interaction, page };
}
