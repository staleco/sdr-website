export type MarketingPage = "home" | "capabilities" | "access";

export interface MarketingAction {
  readonly name: "marketing_page_viewed" | "marketing_docs_clicked";
  readonly page: MarketingPage;
}

export interface MarketingEvent extends MarketingAction {
  readonly schema_version: 1;
  readonly source: "marketing";
  readonly occurred_at: string;
  readonly session_id: string;
}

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

// Only accept the two action fields. The controller owns all delivery metadata.
export function readMarketingAction(input: unknown, pathname: string): MarketingAction | undefined {
  const page = marketingPage(pathname);
  if (!page || !input || typeof input !== "object") {
    return undefined;
  }

  if (Object.getPrototypeOf(input) !== Object.prototype || Reflect.ownKeys(input).length !== 2) {
    return undefined;
  }

  const name: unknown = Object.getOwnPropertyDescriptor(input, "name")?.value;
  const requestedPage: unknown = Object.getOwnPropertyDescriptor(input, "page")?.value;
  if (requestedPage !== page) return undefined;
  if (name !== "marketing_page_viewed" && name !== "marketing_docs_clicked") {
    return undefined;
  }

  return { name, page };
}
