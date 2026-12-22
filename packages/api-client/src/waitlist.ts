// Standalone contract for the browser, BFF and private waitlist transports.
export const pageSize = 20;
export type MemberStatus = "pending" | "confirmed";
export type Invitation = "none" | "queued" | "sending" | "sent" | "failed" | "accepted" | "legacy";

export interface WaitlistSearch {
  status: MemberStatus | "all";
  invitation: Invitation | "all";
  search: string;
  after: number;
}

export interface WaitlistEntry {
  id: number;
  email: string;
  date: string;
  status: MemberStatus;
  invitation: Invitation;
  canResend: boolean;
}

export interface WaitlistPage {
  entries: WaitlistEntry[];
  totals: Record<MemberStatus, number>;
  hasMore: boolean;
}

export type WaitlistChange =
  | { action: "add" | "invite"; email: string }
  | { action: "remove" | "resend"; id: number };

export type ReviewCommand =
  | { action: "search"; filter: WaitlistSearch }
  | (WaitlistChange & { actor: string });

function record(value: unknown, size: number): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === size
  );
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function status(value: unknown): value is MemberStatus {
  return value === "pending" || value === "confirmed";
}

function invitation(value: unknown): value is Invitation {
  return (
    typeof value === "string" &&
    ["none", "queued", "sending", "sent", "failed", "accepted", "legacy"].includes(value)
  );
}

export function isSearch(value: unknown): value is WaitlistSearch {
  return (
    record(value, 4) &&
    count(value.after) &&
    (value.status === "all" || status(value.status)) &&
    (value.invitation === "all" || invitation(value.invitation)) &&
    typeof value.search === "string" &&
    /^[!-~]{0,254}$/.test(value.search)
  );
}

export function isChange(value: unknown): value is WaitlistChange {
  if (!record(value, 2)) return false;
  if (value.action === "add" || value.action === "invite") {
    return typeof value.email === "string" && /^[!-~]{5,254}$/.test(value.email);
  }
  return (
    (value.action === "remove" || value.action === "resend") && count(value.id) && value.id > 0
  );
}

export function isReviewCommand(value: unknown): value is ReviewCommand {
  if (record(value, 2) && value.action === "search") return isSearch(value.filter);
  if (!record(value, 3)) return false;
  const { actor, ...change } = value;
  return typeof actor === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(actor) && isChange(change);
}

export function isEntry(value: unknown): value is WaitlistEntry {
  return (
    record(value, 6) &&
    count(value.id) &&
    value.id > 0 &&
    status(value.status) &&
    invitation(value.invitation) &&
    typeof value.canResend === "boolean" &&
    typeof value.email === "string" &&
    value.email.length <= 254 &&
    /^[^\s@]+@[^\s@]+$/.test(value.email) &&
    typeof value.date === "string" &&
    /^\d{4}-\d\d-\d\d(?: \d\d:\d\d:\d\d)?$/.test(value.date)
  );
}

export function isWaitlistPage(value: unknown): value is WaitlistPage {
  return (
    record(value, 3) &&
    record(value.totals, 2) &&
    count(value.totals.pending) &&
    count(value.totals.confirmed) &&
    Array.isArray(value.entries) &&
    value.entries.length <= pageSize &&
    value.entries.every(isEntry) &&
    typeof value.hasMore === "boolean" &&
    (!value.hasMore || value.entries.length === pageSize)
  );
}
