import { describe, it, expect, vi, beforeEach } from "vitest";
import { UpdateSettingsSchema } from "@/lib/validations/settings";

const { mockFindUnique } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    userSettings: {
      findUnique: mockFindUnique,
    },
  },
}));

import {
  isMoneyTrackerEnabled,
  requireMoneyModuleApi,
} from "@/lib/finance/guard";

describe("UpdateSettingsSchema validation", () => {
  it("accepts valid module toggle and preferences payload", () => {
    const res = UpdateSettingsSchema.safeParse({
      moneyTrackerEnabled: true,
      currency: "inr",
      timezone: "Asia/Kolkata",
      budgetWarningThreshold: 85,
      dashboardFinanceWidgets: { monthlyIncome: true, miniChart: false },
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.currency).toBe("INR");
    }
  });

  it("rejects out-of-range budget warning threshold", () => {
    expect(
      UpdateSettingsSchema.safeParse({ budgetWarningThreshold: 120 }).success
    ).toBe(false);
    expect(
      UpdateSettingsSchema.safeParse({ budgetWarningThreshold: -5 }).success
    ).toBe(false);
  });
});

describe("Money Tracker module guard", () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
  });

  it("returns false and 403 response when module is disabled", async () => {
    mockFindUnique.mockResolvedValue({ moneyTrackerEnabled: false });

    expect(await isMoneyTrackerEnabled("user_1")).toBe(false);
    const guardRes = await requireMoneyModuleApi("user_1");
    expect(guardRes).not.toBeNull();
    expect(guardRes?.status).toBe(403);
  });

  it("returns false and 403 response when settings row does not exist", async () => {
    mockFindUnique.mockResolvedValue(null);

    expect(await isMoneyTrackerEnabled("user_1")).toBe(false);
    const guardRes = await requireMoneyModuleApi("user_1");
    expect(guardRes?.status).toBe(403);
  });

  it("returns true and null response when module is enabled", async () => {
    mockFindUnique.mockResolvedValue({ moneyTrackerEnabled: true });

    expect(await isMoneyTrackerEnabled("user_1")).toBe(true);
    const guardRes = await requireMoneyModuleApi("user_1");
    expect(guardRes).toBeNull();
  });
});
