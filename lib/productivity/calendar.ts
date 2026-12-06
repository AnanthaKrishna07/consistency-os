/**
 * CONSISTENCY OS — Monthly Calendar Aggregator
 */

import { db } from "@/lib/db";
import { endOfMonth, format, startOfMonth } from "date-fns";
import {
  getLocalTodayStr,
  listDateStrRange,
  localDateRangeToUtc,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import {
  isHabitPausedOnDateStr,
  isHabitScheduledOnDateStr,
  normalizePausedRanges,
} from "@/lib/productivity/streaks";
import { DEFAULT_HABIT_COLOR } from "@/lib/productivity/habit-colors";

export interface CalendarDayHabit {
  id: string;
  name: string;
  color: string;
  completed: boolean;
  scheduled: boolean;
}

export interface CalendarDayScheduleItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string | null;
  isCompleted: boolean;
}

export interface CalendarDayGoal {
  id: string;
  title: string;
  type: string;
  status: string;
}

export interface CalendarDayJournal {
  id: string;
  mood: string | null;
  excerpt: string;
}

export interface CalendarDaySummary {
  date: string; // YYYY-MM-DD
  habitsCompleted: number;
  habitsScheduled: number;
  habits: CalendarDayHabit[];
  scheduleItems: CalendarDayScheduleItem[];
  goalsDue: CalendarDayGoal[];
  journal: CalendarDayJournal | null;
}

export interface MonthlyCalendarData {
  month: string; // YYYY-MM
  timezone: string;
  days: Record<string, CalendarDaySummary>;
}

export async function getMonthlyCalendarData(
  userId: string,
  month: string,
  timezone: string
): Promise<MonthlyCalendarData> {
  const [year, m] = month.split("-").map(Number);
  const firstLocal = startOfMonth(new Date(year, m - 1, 1));
  const lastLocal = endOfMonth(firstLocal);
  const fromStr = format(firstLocal, "yyyy-MM-dd");
  const toStr = format(lastLocal, "yyyy-MM-dd");
  const dateStrs = listDateStrRange(fromStr, toStr);
  const { utcFrom, utcTo } = localDateRangeToUtc(fromStr, toStr, timezone);

  const [habits, completions, scheduleItems, journalEntries, goals] =
    await Promise.all([
      db.habit.findMany({
        where: { userId, isActive: true },
        include: {
          schedules: { select: { dayOfWeek: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      db.habitCompletion.findMany({
        where: {
          userId,
          completedOn: { gte: utcFrom, lte: utcTo },
        },
        select: { habitId: true, completedOn: true },
      }),
      db.scheduleItem.findMany({
        where: {
          userId,
          date: { gte: utcFrom, lte: utcTo },
        },
        orderBy: { startTime: "asc" },
      }),
      db.journalEntry.findMany({
        where: {
          userId,
          date: { gte: utcFrom, lte: utcTo },
        },
      }),
      db.goal.findMany({
        where: {
          userId,
          dueDate: { gte: utcFrom, lte: utcTo },
        },
        select: { id: true, title: true, type: true, status: true, dueDate: true },
      }),
    ]);

  // Index completions by dateStr -> Set<habitId>
  const completionMap = new Map<string, Set<string>>();
  for (const c of completions) {
    const dStr = storageDateToLocalDateStr(c.completedOn, timezone);
    if (!completionMap.has(dStr)) completionMap.set(dStr, new Set());
    completionMap.get(dStr)?.add(c.habitId);
  }

  // Index schedule items by dateStr
  const scheduleMap = new Map<string, CalendarDayScheduleItem[]>();
  for (const s of scheduleItems) {
    const dStr = storageDateToLocalDateStr(s.date, timezone);
    if (!scheduleMap.has(dStr)) scheduleMap.set(dStr, []);
    scheduleMap.get(dStr)?.push({
      id: s.id,
      title: s.title,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime ? s.endTime.toISOString() : null,
      isCompleted: s.isCompleted,
    });
  }

  // Index journal by dateStr
  const journalMap = new Map<string, CalendarDayJournal>();
  for (const j of journalEntries) {
    const dStr = storageDateToLocalDateStr(j.date, timezone);
    journalMap.set(dStr, {
      id: j.id,
      mood: j.mood,
      excerpt: j.content.slice(0, 140),
    });
  }

  // Index due goals by dateStr
  const goalMap = new Map<string, CalendarDayGoal[]>();
  for (const g of goals) {
    if (!g.dueDate) continue;
    const dStr = storageDateToLocalDateStr(g.dueDate, timezone);
    if (!goalMap.has(dStr)) goalMap.set(dStr, []);
    goalMap.get(dStr)?.push({
      id: g.id,
      title: g.title,
      type: g.type,
      status: g.status,
    });
  }

  const todayStr = getLocalTodayStr(timezone);
  const days: Record<string, CalendarDaySummary> = {};
  for (const dStr of dateStrs) {
    const doneSet = completionMap.get(dStr) ?? new Set<string>();
    const dayHabits: CalendarDayHabit[] = habits.map((h) => {
      const scheduleDays = h.schedules.map((s) => s.dayOfWeek);
      const paused = isHabitPausedOnDateStr(
        dStr,
        normalizePausedRanges(h.pausedRanges),
        h.isPaused,
        todayStr
      );
      const scheduled = isHabitScheduledOnDateStr(scheduleDays, dStr) && !paused;
      const completed = doneSet.has(h.id);
      return {
        id: h.id,
        name: h.name,
        color: h.color ?? DEFAULT_HABIT_COLOR,
        completed,
        scheduled,
      };
    });

    const scheduledHabits = dayHabits.filter((h) => h.scheduled);
    const habitsCompleted = scheduledHabits.filter((h) => h.completed).length;

    days[dStr] = {
      date: dStr,
      habitsCompleted,
      habitsScheduled: scheduledHabits.length,
      habits: dayHabits.filter((h) => h.scheduled || h.completed),
      scheduleItems: scheduleMap.get(dStr) ?? [],
      goalsDue: goalMap.get(dStr) ?? [],
      journal: journalMap.get(dStr) ?? null,
    };
  }

  return {
    month,
    timezone,
    days,
  };
}
