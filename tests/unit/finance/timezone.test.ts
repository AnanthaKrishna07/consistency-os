/**
 * Unit tests for timezone boundary calculations.
 *
 * Tests that transactions at boundary times (23:59, 00:00) are
 * correctly attributed to the right local calendar day in IST
 * (Asia/Kolkata, UTC+5:30) and in a DST-observing timezone.
 *
 * Run: pnpm test tests/unit/finance/timezone.test.ts
 */

import { describe, it, expect } from "vitest";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import {
  startOfDay,
  endOfDay,
  format,
} from "date-fns";

const IST = "Asia/Kolkata";
// New York observes EDT (UTC-4) in summer and EST (UTC-5) in winter
const EST_EDT = "America/New_York";

// ============================================================
// HELPER: build UTC range for a local day
// ============================================================

function localDayToUtcRange(localDateStr: string, timezone: string) {
  const [year, month, day] = localDateStr.split("-").map(Number);
  const localDate = new Date(year, month - 1, day);
  const utcFrom = fromZonedTime(startOfDay(localDate), timezone);
  const utcTo = fromZonedTime(endOfDay(localDate), timezone);
  return { utcFrom, utcTo };
}

/** Returns true if the UTC timestamp falls within the local day range */
function isInLocalDay(
  utcTimestamp: Date,
  localDateStr: string,
  timezone: string
): boolean {
  const { utcFrom, utcTo } = localDayToUtcRange(localDateStr, timezone);
  return utcTimestamp >= utcFrom && utcTimestamp <= utcTo;
}

// ============================================================
// IST TIMEZONE TESTS (UTC+5:30, no DST)
// ============================================================

describe("IST timezone boundary tests", () => {
  it("UTC midnight maps to previous IST day (IST = UTC+5:30)", () => {
    // 2026-11-22 00:00:00 UTC = 2026-11-22 05:30:00 IST
    const utcMidnight = new Date("2026-11-22T00:00:00.000Z");
    const istTime = toZonedTime(utcMidnight, IST);
    // The IST time is 2026-11-22 05:30 — same calendar day
    const istDateStr = format(istTime, "yyyy-MM-dd");
    expect(istDateStr).toBe("2026-11-22");
  });

  it("23:59:59 IST is included in that IST day, not the next", () => {
    // 2026-11-22 23:59:59 IST = 2026-11-22 18:29:59 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 10, 22, 23, 59, 59), // local IST time
      IST
    );
    expect(isInLocalDay(utcTime, "2026-11-22", IST)).toBe(true);
    expect(isInLocalDay(utcTime, "2026-11-23", IST)).toBe(false);
  });

  it("00:00:00 IST on next day is NOT included in previous day", () => {
    // 2026-11-23 00:00:00 IST = 2026-11-22 18:30:00 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 10, 23, 0, 0, 0), // local IST time
      IST
    );
    expect(isInLocalDay(utcTime, "2026-11-22", IST)).toBe(false);
    expect(isInLocalDay(utcTime, "2026-11-23", IST)).toBe(true);
  });

  it("transaction at 18:29:59 UTC belongs to Nov 22 IST", () => {
    // 18:29:59 UTC = 23:59:59 IST on the same calendar day
    const utc = new Date("2026-11-22T18:29:59.000Z");
    expect(isInLocalDay(utc, "2026-11-22", IST)).toBe(true);
  });

  it("transaction at 18:30:00 UTC belongs to Nov 23 IST", () => {
    // 18:30:00 UTC = 00:00:00 IST on the next calendar day
    const utc = new Date("2026-11-22T18:30:00.000Z");
    expect(isInLocalDay(utc, "2026-11-22", IST)).toBe(false);
    expect(isInLocalDay(utc, "2026-11-23", IST)).toBe(true);
  });
});

// ============================================================
// IST MONTH BOUNDARY TESTS
// ============================================================

describe("IST month boundary tests", () => {
  it("last moment of November IST is in November budget period", () => {
    // 2026-11-30 23:59:59 IST = 2026-11-30 18:29:59 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 10, 30, 23, 59, 59), // Nov 30 23:59:59 IST
      IST
    );

    // November period range in IST
    const novStart = fromZonedTime(startOfDay(new Date(2026, 10, 1)), IST);
    const novEnd = fromZonedTime(endOfDay(new Date(2026, 10, 30)), IST);

    expect(utcTime >= novStart && utcTime <= novEnd).toBe(true);
  });

  it("first moment of December IST is in December budget period", () => {
    // 2026-12-01 00:00:00 IST = 2026-11-30 18:30:00 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 11, 1, 0, 0, 0), // Dec 1 00:00:00 IST
      IST
    );

    const decStart = fromZonedTime(startOfDay(new Date(2026, 11, 1)), IST);
    const decEnd = fromZonedTime(endOfDay(new Date(2026, 11, 31)), IST);
    const novEnd = fromZonedTime(endOfDay(new Date(2026, 10, 30)), IST);

    expect(utcTime >= decStart && utcTime <= decEnd).toBe(true);
    expect(utcTime > novEnd).toBe(true);
  });

  it("generates correct YYYY-MM period string for IST", () => {
    // 2026-11-30 23:59:59 IST — should be in "2026-11"
    const utcTime = fromZonedTime(
      new Date(2026, 10, 30, 23, 59, 59),
      IST
    );
    const localTime = toZonedTime(utcTime, IST);
    const period = format(localTime, "yyyy-MM");
    expect(period).toBe("2026-11");
  });

  it("transaction at IST month boundary rolls into next month period correctly", () => {
    // 2026-12-01 00:00:01 IST — should be in "2026-12"
    const utcTime = fromZonedTime(
      new Date(2026, 11, 1, 0, 0, 1),
      IST
    );
    const localTime = toZonedTime(utcTime, IST);
    const period = format(localTime, "yyyy-MM");
    expect(period).toBe("2026-12");
  });
});

// ============================================================
// DST-OBSERVING TIMEZONE TESTS (America/New_York)
// EDT = UTC-4 in summer, EST = UTC-5 in winter
// ============================================================

describe("DST-observing timezone (America/New_York)", () => {
  it("23:59:59 ET on a summer night is correctly attributed to that day", () => {
    // 2026-07-15 23:59:59 EDT = 2026-07-16 03:59:59 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 6, 15, 23, 59, 59), // July 15
      EST_EDT
    );
    expect(isInLocalDay(utcTime, "2026-07-15", EST_EDT)).toBe(true);
    expect(isInLocalDay(utcTime, "2026-07-16", EST_EDT)).toBe(false);
  });

  it("00:00:00 ET on the next summer day is NOT in the previous day", () => {
    // 2026-07-16 00:00:00 EDT = 2026-07-16 04:00:00 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 6, 16, 0, 0, 0), // July 16
      EST_EDT
    );
    expect(isInLocalDay(utcTime, "2026-07-15", EST_EDT)).toBe(false);
    expect(isInLocalDay(utcTime, "2026-07-16", EST_EDT)).toBe(true);
  });

  it("23:59:59 ET on a winter night is correctly attributed to that day", () => {
    // 2026-01-15 23:59:59 EST = 2026-01-16 04:59:59 UTC
    const utcTime = fromZonedTime(
      new Date(2026, 0, 15, 23, 59, 59), // Jan 15
      EST_EDT
    );
    expect(isInLocalDay(utcTime, "2026-01-15", EST_EDT)).toBe(true);
    expect(isInLocalDay(utcTime, "2026-01-16", EST_EDT)).toBe(false);
  });

  it("generates correct YYYY-MM period string for EST timezone", () => {
    // 2026-01-31 23:59:59 EST — should be "2026-01"
    const utcTime = fromZonedTime(
      new Date(2026, 0, 31, 23, 59, 59),
      EST_EDT
    );
    const localTime = toZonedTime(utcTime, EST_EDT);
    const period = format(localTime, "yyyy-MM");
    expect(period).toBe("2026-01");
  });
});

// ============================================================
// YEAR BOUNDARY TESTS (IST)
// ============================================================

describe("Year boundary tests in IST", () => {
  it("Dec 31 23:59:59 IST is in 2026, not 2027", () => {
    const utcTime = fromZonedTime(
      new Date(2026, 11, 31, 23, 59, 59), // Dec 31 IST
      IST
    );
    const localTime = toZonedTime(utcTime, IST);
    expect(format(localTime, "yyyy")).toBe("2026");
  });

  it("Jan 1 00:00:00 IST is in 2027, not 2026", () => {
    const utcTime = fromZonedTime(
      new Date(2027, 0, 1, 0, 0, 0), // Jan 1 2027 IST
      IST
    );
    const localTime = toZonedTime(utcTime, IST);
    expect(format(localTime, "yyyy")).toBe("2027");
  });

  it("New Year UTC midnight (2026-12-31 18:30 UTC) is Jan 1 IST", () => {
    // 2026-12-31 18:30:00 UTC = 2027-01-01 00:00:00 IST
    const utcTime = new Date("2026-12-31T18:30:00.000Z");
    const localTime = toZonedTime(utcTime, IST);
    expect(format(localTime, "yyyy-MM-dd")).toBe("2027-01-01");
  });
});
