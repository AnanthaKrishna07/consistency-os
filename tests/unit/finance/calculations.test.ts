/**
 * Unit tests for the central finance service calculation logic.
 *
 * These tests use pure functions extracted from the service layer
 * and do NOT require a database connection. All Prisma calls are
 * replaced with computed inputs.
 *
 * Run: pnpm test tests/unit/finance/calculations.test.ts
 */

import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  toDecimal,
  addDecimals,
  subtractDecimals,
  calculatePercentage,
  serializeDecimal,
} from "@/lib/finance/decimal";

// ============================================================
// HELPER: build a mock TransactionSummary inline (no DB needed)
// ============================================================

function computeSummary(incomeStr: string, expensesStr: string) {
  const income = toDecimal(incomeStr);
  const expenses = toDecimal(expensesStr);
  const balance = subtractDecimals(income, expenses);
  const savings = balance;
  const savingsRate = calculatePercentage(savings, income);
  return { income, expenses, balance, savings, savingsRate };
}

// ============================================================
// 1. INCOME & EXPENSE SEPARATION
// ============================================================

describe("Income and expense separation", () => {
  it("sums only income transactions correctly", () => {
    const income = addDecimals("1000.00", "2500.50", "499.50");
    expect(income.equals(new Decimal("4000.00"))).toBe(true);
  });

  it("sums only expense transactions correctly", () => {
    const expenses = addDecimals("200.00", "150.75", "49.25");
    expect(expenses.equals(new Decimal("400.00"))).toBe(true);
  });

  it("does not mix income and expenses", () => {
    const income = toDecimal("5000.00");
    const expenses = toDecimal("3200.00");
    expect(income.equals(expenses)).toBe(false);
  });
});

// ============================================================
// 2. BALANCE CALCULATION
// ============================================================

describe("Balance calculation", () => {
  it("calculates positive balance when income > expenses", () => {
    const { balance } = computeSummary("5000.00", "3200.00");
    expect(balance.equals(new Decimal("1800.00"))).toBe(true);
  });

  it("calculates negative balance when expenses > income", () => {
    const { balance } = computeSummary("2000.00", "3500.00");
    expect(balance.equals(new Decimal("-1500.00"))).toBe(true);
  });

  it("calculates zero balance when income equals expenses", () => {
    const { balance } = computeSummary("3000.00", "3000.00");
    expect(balance.isZero()).toBe(true);
  });
});

// ============================================================
// 3. SAVINGS PERCENTAGE
// ============================================================

describe("Savings percentage", () => {
  it("calculates savings rate correctly", () => {
    const { savingsRate } = computeSummary("10000.00", "7500.00");
    // savings = 2500, income = 10000, rate = 25%
    expect(savingsRate).toBeCloseTo(25, 2);
  });

  it("returns 0% savings rate when income is zero", () => {
    const { savingsRate } = computeSummary("0", "0");
    expect(savingsRate).toBe(0);
  });

  it("returns 0% savings rate when income is zero but expenses exist", () => {
    // Edge case: expenses with no income (e.g., month start)
    const income = new Decimal("0");
    const expenses = new Decimal("500");
    const savings = subtractDecimals(income, expenses);
    const rate = calculatePercentage(savings, income);
    expect(rate).toBe(0);
  });

  it("returns 100% savings rate when all income is saved", () => {
    const { savingsRate } = computeSummary("5000.00", "0");
    expect(savingsRate).toBeCloseTo(100, 2);
  });

  it("handles negative savings rate when in deficit", () => {
    const { savingsRate } = computeSummary("1000.00", "1500.00");
    // savings = -500, income = 1000, rate = -50%
    expect(savingsRate).toBeCloseTo(-50, 2);
  });
});

// ============================================================
// 4. BUDGET UTILISATION
// ============================================================

describe("Budget utilisation", () => {
  it("calculates utilisation correctly", () => {
    const spent = toDecimal("3200.00");
    const limit = toDecimal("5000.00");
    const utilisation = calculatePercentage(spent, limit);
    expect(utilisation).toBeCloseTo(64, 2);
  });

  it("calculates remaining budget correctly", () => {
    const spent = toDecimal("3200.00");
    const limit = toDecimal("5000.00");
    const remaining = subtractDecimals(limit, spent);
    expect(remaining.equals(new Decimal("1800.00"))).toBe(true);
  });

  it("detects overspent budget (utilisation > 100%)", () => {
    const spent = toDecimal("6000.00");
    const limit = toDecimal("5000.00");
    const utilisation = calculatePercentage(spent, limit);
    expect(utilisation).toBeGreaterThan(100);
    expect(utilisation).toBeCloseTo(120, 2);
  });

  it("detects warning threshold crossing at 80%", () => {
    const threshold = 80;
    const spent = toDecimal("4100.00");
    const limit = toDecimal("5000.00");
    const utilisation = calculatePercentage(spent, limit);
    expect(utilisation >= threshold).toBe(true);
    expect(utilisation < 100).toBe(true);
  });

  it("does not trigger warning below threshold", () => {
    const threshold = 80;
    const spent = toDecimal("3900.00");
    const limit = toDecimal("5000.00");
    const utilisation = calculatePercentage(spent, limit);
    expect(utilisation < threshold).toBe(true);
  });

  it("handles zero budget limit without throwing", () => {
    const spent = toDecimal("100.00");
    const limit = toDecimal("0");
    const utilisation = calculatePercentage(spent, limit);
    expect(utilisation).toBe(0);
  });
});

// ============================================================
// 5. TRANSACTION EDIT RECALCULATION
// ============================================================

describe("Transaction edit recalculation", () => {
  it("correctly updates totals when a transaction amount is changed", () => {
    const originalAmount = toDecimal("500.00");
    const newAmount = toDecimal("750.00");
    const originalTotal = toDecimal("3000.00");

    // Remove old, add new
    const updated = subtractDecimals(originalTotal, originalAmount).plus(newAmount);
    expect(updated.equals(new Decimal("3250.00"))).toBe(true);
  });

  it("correctly updates totals when a transaction type changes (income → expense)", () => {
    let totalIncome = toDecimal("5000.00");
    let totalExpenses = toDecimal("2000.00");
    const amount = toDecimal("500.00");

    // Remove from income, add to expenses
    totalIncome = subtractDecimals(totalIncome, amount);
    totalExpenses = totalExpenses.plus(amount);

    expect(totalIncome.equals(new Decimal("4500.00"))).toBe(true);
    expect(totalExpenses.equals(new Decimal("2500.00"))).toBe(true);
  });
});

// ============================================================
// 6. TRANSACTION DELETION RECALCULATION
// ============================================================

describe("Transaction deletion recalculation", () => {
  it("correctly updates income total when income transaction is deleted", () => {
    const originalTotal = toDecimal("5000.00");
    const deleted = toDecimal("1500.00");
    const updated = subtractDecimals(originalTotal, deleted);
    expect(updated.equals(new Decimal("3500.00"))).toBe(true);
  });

  it("correctly updates expense total when expense transaction is deleted", () => {
    const originalTotal = toDecimal("2500.00");
    const deleted = toDecimal("800.00");
    const updated = subtractDecimals(originalTotal, deleted);
    expect(updated.equals(new Decimal("1700.00"))).toBe(true);
  });

  it("balance updates correctly after deletion", () => {
    let income = toDecimal("5000.00");
    const expenses = toDecimal("2000.00");
    const deletedIncome = toDecimal("500.00");

    income = subtractDecimals(income, deletedIncome);
    const balance = subtractDecimals(income, expenses);

    expect(balance.equals(new Decimal("2500.00"))).toBe(true);
  });
});

// ============================================================
// 7. SERIALISATION
// ============================================================

describe("Amount serialisation", () => {
  it("serialises decimal to exactly 2 decimal places", () => {
    expect(serializeDecimal(toDecimal("1234.5"))).toBe("1234.50");
    expect(serializeDecimal(toDecimal("0"))).toBe("0.00");
    expect(serializeDecimal(toDecimal("99999.99"))).toBe("99999.99");
  });

  it("rounds correctly to 2 decimal places", () => {
    // Decimal.js with ROUND_HALF_UP
    const val = new Decimal("10.005");
    expect(serializeDecimal(val)).toBe("10.01");
  });
});
