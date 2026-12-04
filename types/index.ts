// Central type exports for CONSISTENCY OS
// Import from "@/types" throughout the application

export type {
  DateRange,
  TransactionSummary,
  CategoryBreakdown,
  BudgetUtilisation,
  MonthlyTrend,
  DailySpendingEntry,
  TopCategory,
  SavingsGoalProgress,
  FinancialDashboardSummary,
  RecentTransaction,
  ReportTransactionType,
} from "./finance";

export type {
  CategoryDTO,
  TransactionDTO,
  TransactionListResponse,
  BudgetDTO,
  SavingsContributionDTO,
  SavingsGoalDTO,
  SerializedCategoryBreakdown,
  SerializedMonthlyTrend,
  SerializedDailySpending,
  FinancialAnalyticsDTO,
  DashboardFinanceSummaryDTO,
} from "./money";

export type {
  HabitStreakStats,
  HabitDTO,
  HabitCompletionEntry,
  HabitDetailDTO,
  ScheduleItemDTO,
  GoalLinkedHabitDTO,
  GoalDTO,
  JournalEntryDTO,
  DailyCompletionTrendPoint,
  HabitAnalyticsRow,
  MoodCount,
  ProductivityAnalyticsDTO,
} from "./productivity";

// Re-export Prisma types used throughout the app
export type {
  User,
  UserSettings,
  Habit,
  HabitSchedule,
  HabitCompletion,
  Goal,
  GoalHabit,
  ScheduleItem,
  JournalEntry,
  FinancialTransaction,
  FinancialCategory,
  Budget,
  SavingsGoal,
  SavingsContribution,
  GoalType,
  GoalStatus,
  TransactionType,
  PaymentMethod,
  ContributionType,
} from "@prisma/client";
