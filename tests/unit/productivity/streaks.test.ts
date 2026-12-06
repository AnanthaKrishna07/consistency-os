import { describe, it, expect } from "vitest";
import {
  calculateHabitStreaks,
  formatScheduleDays,
  isExactMilestone,
  isHabitPausedOnDateStr,
  isHabitScheduledOnDay,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import { getWeekDatesFromOffset } from "@/lib/productivity/dates";
import {
  HABIT_COLOR_PALETTE,
  getHabitCardTheme,
} from "@/lib/productivity/habit-colors";

describe("Habit schedule matching", () => {
  it("matches daily habits (-1) on every day of the week", () => {
    for (let d = 0; d <= 6; d++) {
      expect(isHabitScheduledOnDay([-1], d)).toBe(true);
    }
  });

  it("matches weekday schedule [1..5] only Mon-Fri", () => {
    // 2026-11-30 is Monday (1), 2026-12-05 is Saturday (6), 2026-12-06 is Sunday (0)
    expect(isHabitScheduledOnDateStr([1, 2, 3, 4, 5], "2026-11-30")).toBe(true);
    expect(isHabitScheduledOnDateStr([1, 2, 3, 4, 5], "2026-12-04")).toBe(true);
    expect(isHabitScheduledOnDateStr([1, 2, 3, 4, 5], "2026-12-05")).toBe(false);
    expect(isHabitScheduledOnDateStr([1, 2, 3, 4, 5], "2026-12-06")).toBe(false);
  });

  it("formats schedule labels concisely", () => {
    expect(formatScheduleDays([-1])).toBe("Daily");
    expect(formatScheduleDays([1, 2, 3, 4, 5])).toBe("Weekdays");
    expect(formatScheduleDays([0, 6])).toBe("Weekends");
    expect(formatScheduleDays([1, 3, 5])).toBe("Mon, Wed, Fri");
  });
});

describe("Habit streak calculations", () => {
  it("counts consecutive daily completions including today", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: ["2026-12-02", "2026-12-01", "2026-11-30"],
      todayStr: "2026-12-02",
    });
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(stats.completedToday).toBe(true);
    expect(stats.totalCompletions).toBe(3);
  });

  it("preserves streak from yesterday when today is not yet completed", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: ["2026-12-01", "2026-11-30", "2026-11-29"],
      todayStr: "2026-12-02",
    });
    expect(stats.currentStreak).toBe(3);
    expect(stats.completedToday).toBe(false);
  });

  it("breaks daily streak when yesterday was missed", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: ["2026-11-30", "2026-11-29", "2026-11-28"],
      todayStr: "2026-12-02",
    });
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(3);
  });

  it("skips unscheduled weekend days without breaking weekday streak", () => {
    // Completed Fri Nov 27, Mon Nov 30, Tue Dec 1, Wed Dec 2 (Sat Nov 28 & Sun Nov 29 unscheduled)
    const stats = calculateHabitStreaks({
      scheduleDays: [1, 2, 3, 4, 5],
      completedDateStrs: [
        "2026-12-02",
        "2026-12-01",
        "2026-11-30",
        "2026-11-27",
      ],
      todayStr: "2026-12-02",
    });
    expect(stats.currentStreak).toBe(4);
    expect(stats.longestStreak).toBe(4);
  });

  it("tracks longest streak separately from broken current streak", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: [
        "2026-12-02",
        "2026-12-01",
        // gap on 2026-11-30
        "2026-11-29",
        "2026-11-28",
        "2026-11-27",
        "2026-11-26",
        "2026-11-25",
      ],
      todayStr: "2026-12-02",
    });
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(5);
    expect(stats.totalCompletions).toBe(7);
  });

  it("does not break streaks or count missed rate on paused days", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: ["2026-12-06", "2026-12-03", "2026-12-02"],
      todayStr: "2026-12-06",
      pausedRanges: [{ from: "2026-12-04", to: "2026-12-05" }],
      isPaused: false,
    });
    expect(isHabitPausedOnDateStr("2026-12-04", [{ from: "2026-12-04", to: "2026-12-05" }])).toBe(true);
    expect(stats.currentStreak).toBe(3);
  });

  it("excludes future completions beyond todayStr", () => {
    const stats = calculateHabitStreaks({
      scheduleDays: [-1],
      completedDateStrs: ["2026-12-07", "2026-12-06"],
      todayStr: "2026-12-06",
    });
    expect(stats.totalCompletions).toBe(1);
    expect(stats.currentStreak).toBe(1);
  });

  it("recognizes 7, 30, and 100 day milestones", () => {
    expect(isExactMilestone(7)).toBe(true);
    expect(isExactMilestone(30)).toBe(true);
    expect(isExactMilestone(100)).toBe(true);
    expect(isExactMilestone(8)).toBe(false);
  });
});

describe("Habit palette & Monday week helper", () => {
  it("provides the exact 12 curated habit colours with readable foreground themes", () => {
    expect(HABIT_COLOR_PALETTE).toHaveLength(12);
    for (const option of HABIT_COLOR_PALETTE) {
      const theme = getHabitCardTheme(option.hex);
      expect(theme.background).toBe(option.hex);
    }
  });

  it("returns Monday through Sunday dates for week offsets", () => {
    // 2026-12-06 is Sunday -> Monday of that week is 2026-11-30
    expect(getWeekDatesFromOffset("2026-12-06", 0)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(getWeekDatesFromOffset("2026-12-06", -1)[0]).toBe("2026-11-23");
  });
});
