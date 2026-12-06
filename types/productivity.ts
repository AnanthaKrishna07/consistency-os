import type { GoalStatus, GoalType } from "@prisma/client";

export interface HabitPauseRange {
  from: string; // YYYY-MM-DD in user timezone
  to: string | null; // null while currently paused
}

export interface HabitStreakStats {
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  completionRate30d: number;
  completedToday: boolean;
}

export interface HabitDTO {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  isActive: boolean;
  isPaused: boolean;
  pausedRanges: HabitPauseRange[];
  reminderEnabled: boolean;
  reminderTime: string | null;
  scheduleDays: number[];
  isScheduledToday: boolean;
  stats: HabitStreakStats;
  recentCompletions: Record<string, boolean>;
  completedDates: string[];
  createdAt: string;
  updatedAt: string;
}

export interface HabitCompletionEntry {
  id: string;
  date: string; // YYYY-MM-DD in user timezone
  note: string | null;
  createdAt: string;
}

export interface HabitDetailDTO extends HabitDTO {
  completions: HabitCompletionEntry[];
  linkedGoals: {
    id: string;
    title: string;
    type: GoalType;
    status: GoalStatus;
  }[];
}

export interface ScheduleItemDTO {
  id: string;
  title: string;
  description: string | null;
  startTime: string; // ISO string
  endTime: string | null; // ISO string
  date: string; // YYYY-MM-DD in user timezone
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GoalLinkedHabitDTO {
  id: string;
  name: string;
  color: string | null;
  currentStreak: number;
  completionRate30d: number;
}

export interface GoalDTO {
  id: string;
  title: string;
  description: string | null;
  type: GoalType;
  status: GoalStatus;
  dueDate: string | null;
  habits: GoalLinkedHabitDTO[];
  consistencyRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntryDTO {
  id: string;
  date: string; // YYYY-MM-DD in user timezone
  content: string;
  mood: string | null;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCompletionTrendPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "Dec 02"
  completed: number;
  scheduled: number;
  rate: number; // 0 - 100
}

export interface HabitAnalyticsRow {
  id: string;
  name: string;
  color: string;
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  completionRate: number;
  scheduledDaysCount: number;
  completedDaysCount: number;
}

export interface MoodCount {
  mood: string;
  count: number;
}

export interface ProductivityAnalyticsDTO {
  days: number;
  overallCompletionRate: number;
  totalCompletionsInPeriod: number;
  activeHabitsCount: number;
  bestCurrentStreak: number;
  bestLongestStreak: number;
  scheduleCompletedCount: number;
  scheduleTotalCount: number;
  scheduleCompletionRate: number;
  journalCountInPeriod: number;
  goalsSummary: {
    inProgress: number;
    completed: number;
    abandoned: number;
  };
  dailyTrend: DailyCompletionTrendPoint[];
  habitBreakdown: HabitAnalyticsRow[];
  moodDistribution: MoodCount[];
}
