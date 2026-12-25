import { describe, expect, it } from "vitest";
import {
  ADMIN_ACCOUNT_PAGE_SIZE,
  type AdminAccountPage,
  type AdminAccountSummary,
  isAdminAccountPage,
  isAdminAccountSearch,
  isAdminAccountStatusChange,
  isAdminAccountSummary,
} from "./admin-accounts";

const summary: AdminAccountSummary = {
  userId: "user_member_1",
  status: "active",
  tier: "free",
  limits: { maxActiveKeys: 5, requestsPerDay: 1000 },
  updatedAt: "2026-12-24T12:00:00Z",
};

const page: AdminAccountPage = {
  accounts: [summary],
  totals: { waitlisted: 2, active: 1, inactive: 0, suspended: 0 },
  nextAfter: null,
  hasMore: false,
};

describe("admin accounts validators", () => {
  it("validates bounded account search inputs", () => {
    expect(isAdminAccountSearch({ status: "all", search: "", after: 0 })).toBe(true);
    expect(isAdminAccountSearch({ status: "suspended", search: "user_123", after: 20 })).toBe(true);

    expect(isAdminAccountSearch({ status: "unknown", search: "", after: 0 })).toBe(false);
    expect(isAdminAccountSearch({ status: "all", search: "bad space", after: 0 })).toBe(false);
    expect(isAdminAccountSearch({ status: "all", search: "x".repeat(255), after: 0 })).toBe(false);
    expect(isAdminAccountSearch({ status: "all", search: "", after: -1 })).toBe(false);
    expect(isAdminAccountSearch({ status: "all", search: "", after: 1.5 })).toBe(false);
    expect(isAdminAccountSearch({ status: "all", search: "", after: 0, extra: true })).toBe(false);
  });

  it("validates account status change requests", () => {
    expect(isAdminAccountStatusChange({ userId: "user_abc-1", status: "active" })).toBe(true);
    expect(isAdminAccountStatusChange({ userId: "user_abc-1", status: "waitlisted" })).toBe(true);
    expect(isAdminAccountStatusChange({ userId: "user_abc-1", status: "inactive" })).toBe(true);
    expect(isAdminAccountStatusChange({ userId: "user_abc-1", status: "suspended" })).toBe(true);

    expect(isAdminAccountStatusChange({ userId: "", status: "active" })).toBe(false);
    expect(isAdminAccountStatusChange({ userId: "user/bad", status: "active" })).toBe(false);
    expect(isAdminAccountStatusChange({ userId: "user_1", status: "deleted" })).toBe(false);
    expect(
      isAdminAccountStatusChange({ userId: "user_1", status: "active", actor: "spoofed" }),
    ).toBe(false);
  });

  it("validates account summaries and rejects extra or malformed fields", () => {
    expect(isAdminAccountSummary(summary)).toBe(true);
    expect(isAdminAccountSummary({ ...summary, secret: "leak" })).toBe(false);
    expect(isAdminAccountSummary({ ...summary, tier: "bad\nline" })).toBe(false);
    expect(
      isAdminAccountSummary({ ...summary, limits: { maxActiveKeys: -1, requestsPerDay: 100 } }),
    ).toBe(false);
  });

  it("validates account pages and pagination cursor invariants", () => {
    expect(isAdminAccountPage(page)).toBe(true);
    expect(isAdminAccountPage({ ...page, hasMore: true, nextAfter: 42 })).toBe(true);

    expect(isAdminAccountPage({ ...page, hasMore: true, nextAfter: null })).toBe(false);
    expect(isAdminAccountPage({ ...page, hasMore: true, nextAfter: 0 })).toBe(false);
    expect(isAdminAccountPage({ ...page, hasMore: false, nextAfter: 42 })).toBe(false);
    expect(isAdminAccountPage({ ...page, accounts: [], hasMore: true, nextAfter: 42 })).toBe(false);
    expect(
      isAdminAccountPage({
        ...page,
        accounts: Array.from({ length: ADMIN_ACCOUNT_PAGE_SIZE + 1 }, (_, i) => ({
          ...summary,
          userId: `user_${i}`,
        })),
      }),
    ).toBe(false);
    expect(isAdminAccountPage({ ...page, totals: { active: 1 } })).toBe(false);
  });
});
