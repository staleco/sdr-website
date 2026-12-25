import { isAccountLimits, isAccountStatus } from "./dashboard";
import type { AccountLimits, AccountStatus } from "./types";

export const ADMIN_ACCOUNT_PAGE_SIZE = 20;

export interface AdminAccountSummary {
  userId: string;
  status: AccountStatus;
  tier: string;
  limits: AccountLimits;
  updatedAt: string;
}

export interface AdminAccountSearch {
  status: AccountStatus | "all";
  search: string;
  after: number;
}

export interface AdminAccountPage {
  accounts: AdminAccountSummary[];
  totals: Record<AccountStatus, number>;
  nextAfter: number | null;
  hasMore: boolean;
}

export interface AdminAccountStatusChange {
  userId: string;
  status: AccountStatus;
}

function isRecord(value: unknown, exactKeys: number): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === exactKeys
  );
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isBoundedText(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= min &&
    value.length <= max &&
    !/[\r\n\0]/.test(value)
  );
}

export function isAdminUserId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

export function isAdminAccountSearch(value: unknown): value is AdminAccountSearch {
  return (
    isRecord(value, 3) &&
    (value.status === "all" || isAccountStatus(value.status)) &&
    typeof value.search === "string" &&
    /^[!-~]{0,254}$/.test(value.search) &&
    isNonNegativeInt(value.after)
  );
}

export function isAdminAccountStatusChange(value: unknown): value is AdminAccountStatusChange {
  return isRecord(value, 2) && isAdminUserId(value.userId) && isAccountStatus(value.status);
}

export function isAdminAccountSummary(value: unknown): value is AdminAccountSummary {
  return (
    isRecord(value, 5) &&
    isAdminUserId(value.userId) &&
    isAccountStatus(value.status) &&
    isBoundedText(value.tier, 1, 32) &&
    isAccountLimits(value.limits) &&
    isBoundedText(value.updatedAt, 1, 64)
  );
}

function isAccountTotals(value: unknown): value is Record<AccountStatus, number> {
  return (
    isRecord(value, 4) &&
    isNonNegativeInt(value.waitlisted) &&
    isNonNegativeInt(value.active) &&
    isNonNegativeInt(value.inactive) &&
    isNonNegativeInt(value.suspended)
  );
}

export function isAdminAccountPage(value: unknown): value is AdminAccountPage {
  if (!isRecord(value, 4)) return false;
  if (!Array.isArray(value.accounts) || value.accounts.length > ADMIN_ACCOUNT_PAGE_SIZE) {
    return false;
  }
  if (!value.accounts.every(isAdminAccountSummary) || !isAccountTotals(value.totals)) {
    return false;
  }
  if (typeof value.hasMore !== "boolean") return false;
  if (value.hasMore) {
    return value.accounts.length > 0 && isPositiveInt(value.nextAfter);
  }
  return value.nextAfter === null;
}
