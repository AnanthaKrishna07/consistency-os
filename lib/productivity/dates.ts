/**
 * CONSISTENCY OS — Timezone-Aware Productivity Date Helpers
 *
 * All calendar-day entities (HabitCompletion.completedOn, ScheduleItem.date,
 * JournalEntry.date) represent a local calendar date in the user's configured
 * IANA timezone, stored as UTC instant of midnight in that timezone
 * (matching prisma/seed.ts).
 */

import { db } from "@/lib/db";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import { addDays, endOfDay, format, startOfDay, subDays } from "date-fns";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

/**
 * Fetch the user's configured timezone from UserSettings, falling back to DEFAULT_TIMEZONE.
 */
export async function getUserTimezone(userId: string): Promise<string> {
  const settings = await db.userSettings.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return settings?.timezone || DEFAULT_TIMEZONE;
}

/**
 * Parse a YYYY-MM-DD string into a local Date (year, month, day at 00:00:00).
 */
export function parseLocalDateStr(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Get today's date string (YYYY-MM-DD) in the user's timezone.
 */
export function getLocalTodayStr(timezone: string, now: Date = new Date()): string {
  const zoned = toZonedTime(now, timezone);
  return format(zoned, "yyyy-MM-dd");
}

/**
 * Convert a local YYYY-MM-DD date string into the UTC storage Date representing
 * midnight (00:00:00) of that calendar day in the user's timezone.
 */
export function localDateStrToStorageDate(
  dateStr: string,
  timezone: string
): Date {
  const localMidnight = parseLocalDateStr(dateStr);
  return fromZonedTime(localMidnight, timezone);
}

/**
 * Convert a stored UTC Date back into a YYYY-MM-DD string in the user's timezone.
 */
export function storageDateToLocalDateStr(
  date: Date,
  timezone: string
): string {
  const zoned = toZonedTime(date, timezone);
  return format(zoned, "yyyy-MM-dd");
}

/**
 * Get UTC [start, end] range covering local YYYY-MM-DD dates from `fromStr` to `toStr`.
 */
export function localDateRangeToUtc(
  fromStr: string,
  toStr: string,
  timezone: string
): { utcFrom: Date; utcTo: Date } {
  const localFrom = startOfDay(parseLocalDateStr(fromStr));
  const localTo = endOfDay(parseLocalDateStr(toStr));
  return {
    utcFrom: fromZonedTime(localFrom, timezone),
    utcTo: fromZonedTime(localTo, timezone),
  };
}

/**
 * Get local day-of-week (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD string.
 */
export function getLocalDayOfWeek(dateStr: string): number {
  return parseLocalDateStr(dateStr).getDay();
}

/**
 * Shift a YYYY-MM-DD string by N calendar days (positive = future, negative = past).
 */
export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const d = parseLocalDateStr(dateStr);
  const shifted = deltaDays >= 0 ? addDays(d, deltaDays) : subDays(d, -deltaDays);
  return format(shifted, "yyyy-MM-dd");
}

/**
 * Generate an inclusive ascending list of YYYY-MM-DD strings between fromStr and toStr.
 */
export function listDateStrRange(fromStr: string, toStr: string): string[] {
  const result: string[] = [];
  let cursor = parseLocalDateStr(fromStr);
  const end = parseLocalDateStr(toStr);
  while (cursor <= end) {
    result.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return result;
}

/**
 * Return the 7 local YYYY-MM-DD dates (Monday .. Sunday) for the week at
 * `weekOffset` relative to `todayStr`'s week (0 = current week, -1 = last week).
 */
export function getWeekDatesFromOffset(
  todayStr: string,
  weekOffset = 0
): string[] {
  const anchor = parseLocalDateStr(todayStr);
  const day = anchor.getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = addDays(anchor, diffToMonday + weekOffset * 7);
  return Array.from({ length: 7 }, (_, idx) =>
    format(addDays(monday, idx), "yyyy-MM-dd")
  );
}
