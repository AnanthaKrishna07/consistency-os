import { describe, it, expect } from "vitest";
import {
  CreateBudgetSchema,
  UpdateBudgetSchema,
} from "@/lib/validations/budget";
import {
  AddContributionSchema,
  CreateSavingsGoalSchema,
  UpdateSavingsGoalSchema,
} from "@/lib/validations/savings";
import {
  addDecimals,
  calculatePercentage,
  serializeDecimal,
  subtractDecimals,
  toDecimal,
} from "@/lib/finance/decimal";

describe("Budget validation schemas", () => {
  it("accepts overall monthly budget (null categoryId)", () => {
    const res = CreateBudgetSchema.safeParse({
      period: "2026-12",
      categoryId: null,
      limitAmount: "50000.00",
      warningThreshold: 80,
    });
    expect(res.success).toBe(true);
  });

  it("rejects invalid YYYY-MM period or threshold > 100", () => {
    expect(
      CreateBudgetSchema.safeParse({
        period: "2026-13",
        limitAmount: "1000.00",
      }).success
    ).toBe(false);

    expect(
      UpdateBudgetSchema.safeParse({
        warningThreshold: 105,
      }).success
    ).toBe(false);
  });
});

describe("Savings goal & contribution schemas + decimal precision", () => {
  it("validates savings goal creation and updates", () => {
    expect(
      CreateSavingsGoalSchema.safeParse({
        name: "Emergency Fund",
        targetAmount: "150000.00",
        targetDate: "2027-06-01T12:00:00.000Z",
      }).success
    ).toBe(true);

    expect(
      UpdateSavingsGoalSchema.safeParse({ isCompleted: true }).success
    ).toBe(true);
  });

  it("validates contribution and withdrawal payloads", () => {
    expect(
      AddContributionSchema.safeParse({
        type: "CONTRIBUTION",
        amount: "2500.50",
        date: "2026-12-04T10:00:00.000Z",
        note: "Bonus transfer",
      }).success
    ).toBe(true);

    expect(
      AddContributionSchema.safeParse({
        type: "WITHDRAWAL",
        amount: "0.00",
        date: "2026-12-04T10:00:00.000Z",
      }).success
    ).toBe(false);
  });

  it("computes contributions, withdrawals, and completion accurately without float drift", () => {
    const target = toDecimal("1000.00");
    let current = toDecimal("0.00");
    current = addDecimals(current, "333.33");
    current = addDecimals(current, "666.67");
    expect(serializeDecimal(current)).toBe("1000.00");
    expect(current.gte(target)).toBe(true);
    expect(calculatePercentage(current, target)).toBe(100);

    current = subtractDecimals(current, "250.25");
    expect(serializeDecimal(current)).toBe("749.75");
    expect(calculatePercentage(current, target)).toBe(74.98);
  });
});
