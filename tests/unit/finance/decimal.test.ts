/**
 * Unit tests for decimal.ts helpers.
 * Verifies that financial arithmetic never uses native JS float arithmetic.
 *
 * Run: pnpm test tests/unit/finance/decimal.test.ts
 */

import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  toDecimal,
  addDecimals,
  subtractDecimals,
  multiplyDecimals,
  safeDivide,
  calculatePercentage,
  serializeDecimal,
  parseDecimal,
  isPositive,
  isNegative,
  isZero,
  clampMin,
  formatCurrency,
  formatCompactCurrency,
  currencyLocale,
} from "@/lib/finance/decimal";

// ============================================================
// FLOAT PRECISION — the core problem being solved
// ============================================================

describe("Decimal precision (no native float arithmetic)", () => {
  it("0.1 + 0.2 = 0.30 exactly (not 0.30000000000000004)", () => {
    // Native JS: 0.1 + 0.2 === 0.30000000000000004
    expect(0.1 + 0.2).not.toBe(0.3); // confirm the JS float problem exists

    // decimal.js: exact
    const result = addDecimals("0.1", "0.2");
    expect(result.equals(new Decimal("0.3"))).toBe(true);
    expect(serializeDecimal(result)).toBe("0.30");
  });

  it("1.005 rounds to 1.01 (not 1.00 due to float representation)", () => {
    const val = toDecimal("1.005");
    expect(serializeDecimal(val)).toBe("1.01");
  });

  it("large amounts maintain precision", () => {
    // ₹1,00,00,000.00 (10 million)
    const amount = addDecimals("5000000.00", "5000000.00");
    expect(amount.equals(new Decimal("10000000.00"))).toBe(true);
    expect(serializeDecimal(amount)).toBe("10000000.00");
  });

  it("very small amounts do not lose precision", () => {
    const a = toDecimal("0.01");
    const b = toDecimal("0.01");
    const result = addDecimals(a, b);
    expect(result.equals(new Decimal("0.02"))).toBe(true);
  });

  it("subtraction does not produce floating point errors", () => {
    const result = subtractDecimals("1.10", "0.90");
    expect(result.equals(new Decimal("0.20"))).toBe(true);
    expect(serializeDecimal(result)).toBe("0.20");
  });
});

// ============================================================
// SERIALISATION
// ============================================================

describe("serializeDecimal", () => {
  it("produces exactly 2 decimal places for whole numbers", () => {
    expect(serializeDecimal(toDecimal("100"))).toBe("100.00");
  });

  it("produces exactly 2 decimal places for 1 decimal input", () => {
    expect(serializeDecimal(toDecimal("99.5"))).toBe("99.50");
  });

  it("preserves exactly 2 decimal places", () => {
    expect(serializeDecimal(toDecimal("1234.56"))).toBe("1234.56");
  });

  it("handles zero", () => {
    expect(serializeDecimal(toDecimal("0"))).toBe("0.00");
  });

  it("handles negative values", () => {
    expect(serializeDecimal(toDecimal("-500.50"))).toBe("-500.50");
  });
});

// ============================================================
// SAFE DIVIDE
// ============================================================

describe("safeDivide", () => {
  it("divides correctly", () => {
    const result = safeDivide("10.00", "4");
    expect(result.equals(new Decimal("2.5"))).toBe(true);
  });

  it("returns 0 when denominator is 0 (no throw)", () => {
    const result = safeDivide("100.00", "0");
    expect(result.isZero()).toBe(true);
  });

  it("returns 0 when both are 0", () => {
    const result = safeDivide("0", "0");
    expect(result.isZero()).toBe(true);
  });

  it("handles large numerator with small denominator", () => {
    const result = safeDivide("1000000.00", "3");
    expect(result.greaterThan(0)).toBe(true);
  });
});

// ============================================================
// CALCULATE PERCENTAGE
// ============================================================

describe("calculatePercentage", () => {
  it("calculates 50% correctly", () => {
    expect(calculatePercentage("50", "100")).toBe(50);
  });

  it("returns 0 when total is 0", () => {
    expect(calculatePercentage("50", "0")).toBe(0);
  });

  it("returns 0 when both are 0", () => {
    expect(calculatePercentage("0", "0")).toBe(0);
  });

  it("handles percentages greater than 100", () => {
    // Over-budget scenario
    const result = calculatePercentage("6000", "5000");
    expect(result).toBeCloseTo(120, 2);
  });

  it("rounds to 2 decimal places", () => {
    // 1/3 = 33.333...%
    const result = calculatePercentage("1", "3");
    expect(result).toBeCloseTo(33.33, 1);
  });
});

// ============================================================
// ARITHMETIC OPERATIONS
// ============================================================

describe("addDecimals", () => {
  it("sums multiple values correctly", () => {
    const result = addDecimals("100.00", "200.00", "300.00");
    expect(result.equals(new Decimal("600.00"))).toBe(true);
  });

  it("returns 0 for empty input", () => {
    const result = addDecimals();
    expect(result.isZero()).toBe(true);
  });

  it("handles Prisma.Decimal compatible input (via toString)", () => {
    // Simulate Prisma Decimal returned from DB
    const prismaDecimal = { toString: () => "1234.56" };
    const result = addDecimals(prismaDecimal.toString());
    expect(result.equals(new Decimal("1234.56"))).toBe(true);
  });
});

describe("subtractDecimals", () => {
  it("subtracts correctly", () => {
    const result = subtractDecimals("500.00", "200.00");
    expect(result.equals(new Decimal("300.00"))).toBe(true);
  });

  it("returns negative when b > a", () => {
    const result = subtractDecimals("100.00", "200.00");
    expect(result.equals(new Decimal("-100.00"))).toBe(true);
    expect(isNegative(result)).toBe(true);
  });
});

describe("multiplyDecimals", () => {
  it("multiplies correctly", () => {
    const result = multiplyDecimals("100.00", "1.08");
    expect(result.equals(new Decimal("108.00"))).toBe(true);
  });
});

// ============================================================
// COMPARISON HELPERS
// ============================================================

describe("Comparison helpers", () => {
  it("isPositive returns true for positive", () => {
    expect(isPositive("100.00")).toBe(true);
  });

  it("isPositive returns false for zero", () => {
    expect(isPositive("0")).toBe(false);
  });

  it("isPositive returns false for negative", () => {
    expect(isPositive("-100.00")).toBe(false);
  });

  it("isNegative returns true for negative", () => {
    expect(isNegative("-50.00")).toBe(true);
  });

  it("isZero returns true for zero", () => {
    expect(isZero("0")).toBe(true);
    expect(isZero("0.00")).toBe(true);
  });

  it("clampMin clamps below minimum to minimum", () => {
    const result = clampMin("-100", "0");
    expect(result.isZero()).toBe(true);
  });

  it("clampMin does not clamp values above minimum", () => {
    const result = clampMin("500", "0");
    expect(result.equals(new Decimal("500"))).toBe(true);
  });
});

// ============================================================
// PARSE / SERIALISE ROUND-TRIP
// ============================================================

describe("Parse and serialise round-trip", () => {
  it("round-trips correctly through serialise → parse", () => {
    const original = toDecimal("1234.56");
    const serialised = serializeDecimal(original);
    const parsed = parseDecimal(serialised);
    expect(parsed.equals(original)).toBe(true);
  });
});

// ============================================================
// CURRENCY FORMATTING (INR & MULTI-CURRENCY)
// ============================================================

describe("Currency formatting (INR default & Indian numbering)", () => {
  it("formats INR by default using Indian numbering system (en-IN)", () => {
    expect(formatCurrency("5000")).toBe("₹5,000.00");
    expect(formatCurrency("150000")).toBe("₹1,50,000.00");
    expect(formatCurrency("10000000")).toBe("₹1,00,00,000.00");
  });

  it("maps currency codes to appropriate locales", () => {
    expect(currencyLocale("INR")).toBe("en-IN");
    expect(currencyLocale("USD")).toBe("en-US");
    expect(currencyLocale("EUR")).toBe("en-DE");
    expect(currencyLocale("UNKNOWN")).toBe("en-IN");
  });

  it("preserves user-configured non-INR currencies cleanly", () => {
    expect(formatCurrency("1234.5", "USD")).toBe("$1,234.50");
  });

  it("formats compact currency values without throwing", () => {
    expect(formatCompactCurrency("150000", "INR", "en-IN")).toContain("₹");
    expect(formatCompactCurrency("1500", "USD", "en-US")).toContain("$");
  });
});
