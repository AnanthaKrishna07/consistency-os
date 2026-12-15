/**
 * Financial decimal utilities for CONSISTENCY OS.
 *
 * Rules enforced here:
 * - ALL financial arithmetic uses decimal.js — never native JS number arithmetic.
 * - Serialisation to JSON always produces strings with exactly 2 decimal places.
 * - Division by zero returns Decimal(0) — never throws.
 * - Currency formatting uses Intl.NumberFormat at the presentation layer.
 */

import Decimal from "decimal.js";
import type { Prisma } from "@prisma/client";

// Configure global Decimal precision and rounding for financial use
Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -20,
  toExpPos: 20,
});

// ============================================================
// TYPE CONVERSION
// ============================================================

/**
 * Safely convert a value to a Decimal instance.
 * Accepts string, number, Prisma.Decimal, or existing Decimal.
 * Never silently loses precision.
 */
export function toDecimal(
  value: string | number | Decimal | Prisma.Decimal
): Decimal {
  if (value instanceof Decimal) return value;
  // Prisma.Decimal has a toString() method
  return new Decimal(value.toString());
}

// ============================================================
// ARITHMETIC (safe — no native number arithmetic for money)
// ============================================================

/** Sum any number of Decimal-compatible values. Returns Decimal(0) for empty input. */
export function addDecimals(
  ...amounts: Array<string | number | Decimal | Prisma.Decimal>
): Decimal {
  return amounts.reduce<Decimal>(
    (acc, val) => acc.plus(toDecimal(val)),
    new Decimal(0)
  );
}

/** Subtract b from a. */
export function subtractDecimals(
  a: string | number | Decimal | Prisma.Decimal,
  b: string | number | Decimal | Prisma.Decimal
): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

/** Multiply two values. */
export function multiplyDecimals(
  a: string | number | Decimal | Prisma.Decimal,
  b: string | number | Decimal | Prisma.Decimal
): Decimal {
  return toDecimal(a).times(toDecimal(b));
}

/**
 * Safely divide a by b.
 * Returns Decimal(0) if b is zero — never throws.
 */
export function safeDivide(
  numerator: string | number | Decimal | Prisma.Decimal,
  denominator: string | number | Decimal | Prisma.Decimal
): Decimal {
  const d = toDecimal(denominator);
  if (d.isZero()) return new Decimal(0);
  return toDecimal(numerator).dividedBy(d);
}

/**
 * Calculate (part / total) * 100 as a plain number for chart/display use.
 * Returns 0 if total is 0 to avoid division-by-zero.
 * Result is rounded to 2 decimal places.
 */
export function calculatePercentage(
  part: string | number | Decimal | Prisma.Decimal,
  total: string | number | Decimal | Prisma.Decimal
): number {
  const p = toDecimal(part);
  const t = toDecimal(total);
  if (t.isZero()) return 0;
  return p.dividedBy(t).times(100).toDecimalPlaces(2).toNumber();
}

// ============================================================
// SERIALISATION
// ============================================================

/**
 * Serialise a Decimal to a string with exactly 2 decimal places.
 * Always use this when sending financial amounts over the API boundary.
 * Never use JSON.stringify directly on a Prisma.Decimal.
 */
export function serializeDecimal(
  value: string | number | Decimal | Prisma.Decimal
): string {
  return toDecimal(value).toFixed(2);
}

/**
 * Parse a serialised decimal string back to a Decimal instance.
 * Use on the client side when receiving API responses.
 */
export function parseDecimal(value: string): Decimal {
  return new Decimal(value);
}

// ============================================================
// CURRENCY FORMATTING (presentation layer only)
// ============================================================

const currencyFormatterCache = new Map<string, Intl.NumberFormat>();
const compactFormatterCache = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(currency: string, locale: string): Intl.NumberFormat {
  const key = `${locale}|${currency}`;
  let formatter = currencyFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    currencyFormatterCache.set(key, formatter);
  }
  return formatter;
}

function getCompactCurrencyFormatter(
  currency: string,
  locale: string
): Intl.NumberFormat {
  const key = `${locale}|${currency}`;
  let formatter = compactFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    compactFormatterCache.set(key, formatter);
  }
  return formatter;
}

/**
 * Return the currency symbol for a given ISO 4217 currency code using cached Intl.NumberFormat.
 */
export function getCurrencySymbol(currency: string = "INR"): string {
  try {
    const parts = getCurrencyFormatter(currency, currencyLocale(currency)).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

/**
 * Format a Decimal amount as a localised currency string.
 *
 * Uses cached Intl.NumberFormat — formatting only, no arithmetic.
 *
 * Examples:
 *   formatCurrency(Decimal("125000"), "INR", "en-IN") → "₹1,25,000.00"
 *   formatCurrency(Decimal("1234.5"),  "USD", "en-US") → "$1,234.50"
 */
export function formatCurrency(
  amount: string | number | Decimal | Prisma.Decimal,
  currency: string = "INR",
  locale?: string
): string {
  // Convert to number only for Intl.NumberFormat — arithmetic is already done
  const numericValue = toDecimal(amount).toNumber();
  const resolvedLocale = locale ?? currencyLocale(currency);
  return getCurrencyFormatter(currency, resolvedLocale).format(numericValue);
}

/**
 * Format a compact currency label for chart axes (e.g. "₹12K" or "$1.5K").
 */
export function formatCompactCurrency(
  amount: string | number | Decimal | Prisma.Decimal,
  currency: string = "INR",
  locale?: string
): string {
  const numericValue = toDecimal(amount).toNumber();
  const resolvedLocale = locale ?? currencyLocale(currency);
  return getCompactCurrencyFormatter(currency, resolvedLocale).format(numericValue);
}

/**
 * Map an ISO 4217 currency code to the best Intl locale for formatting.
 * Defaults to "en-IN" so Indian Rupee formatting works seamlessly out of the box.
 */
export function currencyLocale(currency: string): string {
  const localeMap: Record<string, string> = {
    INR: "en-IN",
    USD: "en-US",
    EUR: "en-DE",
    GBP: "en-GB",
    JPY: "ja-JP",
    AUD: "en-AU",
    CAD: "en-CA",
    SGD: "en-SG",
    AED: "ar-AE",
  };
  return localeMap[currency] ?? "en-IN";
}

// ============================================================
// COMPARISON HELPERS
// ============================================================

/** Returns true if value is greater than zero. */
export function isPositive(
  value: string | number | Decimal | Prisma.Decimal
): boolean {
  return toDecimal(value).greaterThan(0);
}

/** Returns true if value is less than zero. */
export function isNegative(
  value: string | number | Decimal | Prisma.Decimal
): boolean {
  return toDecimal(value).lessThan(0);
}

/** Returns true if value equals zero. */
export function isZero(
  value: string | number | Decimal | Prisma.Decimal
): boolean {
  return toDecimal(value).isZero();
}

/** Clamp a value to a minimum. Useful for ensuring amounts >= 0 for display. */
export function clampMin(
  value: string | number | Decimal | Prisma.Decimal,
  min: string | number | Decimal | Prisma.Decimal = 0
): Decimal {
  const v = toDecimal(value);
  const m = toDecimal(min);
  return v.lessThan(m) ? m : v;
}
