import type { Prisma } from "@prisma/client";

// ============================================================
// DATE RANGE
// ============================================================

export interface DateRange {
  from: Date;
  to: Date;
}

// ============================================================
// TRANSACTION SUMMARY
// Used by dashboard cards and finance overview
// ============================================================

export interface TransactionSummary {
  /** Sum of all INCOME transactions in the range */
  income: Prisma.Decimal;
  /** Sum of all EXPENSE transactions in the range */
  expenses: Prisma.Decimal;
  /** income - expenses */
  balance: Prisma.Decimal;
  /** income - expenses (alias for financial context) */
  savings: Prisma.Decimal;
  /**
   * (savings / income) * 100.
   * Returns 0 when income is 0 to avoid division-by-zero.
   */
  savingsRate: number;
  /** Number of INCOME transactions */
  incomeCount: number;
  /** Number of EXPENSE transactions */
  expenseCount: number;
}

// ============================================================
// CATEGORY BREAKDOWN
// Used by pie charts and category tables
// ============================================================

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  categoryIcon?: string;
  categoryColor?: string;
  transactionType: "INCOME" | "EXPENSE";
  total: Prisma.Decimal;
  /**
   * Percentage of the total income or total expenses this category represents.
   * Returns 0 when the grand total is 0.
   */
  percentage: number;
  transactionCount: number;
}

// ============================================================
// BUDGET UTILISATION
// Used by budget cards and budget analytics
// ============================================================

export interface BudgetUtilisation {
  budgetId: string;
  period: string;
  name: string | null;
  startDate: string;
  endDate: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  limitAmount: Prisma.Decimal;
  spent: Prisma.Decimal;
  remaining: Prisma.Decimal;
  /**
   * (spent / limitAmount) * 100.
   * Can exceed 100 when overspent.
   * Returns 0 when limitAmount is 0 (defensive).
   */
  utilisation: number;
  warningThreshold: number;
  isWarning: boolean;
  isOverspent: boolean;
}

// ============================================================
// MONTHLY TREND
// Used by monthly income vs expense bar charts
// ============================================================

export interface MonthlyTrend {
  /** YYYY-MM format, e.g. "2026-11" */
  month: string;
  /** Human-readable label, e.g. "Nov 2026" */
  label: string;
  income: Prisma.Decimal;
  expenses: Prisma.Decimal;
  savings: Prisma.Decimal;
  savingsRate: number;
}

// ============================================================
// DAILY SPENDING TREND
// Used by daily spending line/bar charts
// ============================================================

export interface DailySpendingEntry {
  /** ISO date string YYYY-MM-DD */
  date: string;
  amount: Prisma.Decimal;
  transactionCount: number;
}

// ============================================================
// TOP CATEGORIES
// Used by top spending / top income charts
// ============================================================

export interface TopCategory {
  categoryId: string;
  categoryName: string;
  total: Prisma.Decimal;
  percentage: number;
  transactionCount: number;
  rank: number;
}

// ============================================================
// SAVINGS GOAL PROGRESS
// Used by savings goal cards
// ============================================================

export interface SavingsGoalProgress {
  goalId: string;
  name: string;
  targetAmount: Prisma.Decimal;
  currentAmount: Prisma.Decimal;
  remaining: Prisma.Decimal;
  /**
   * (currentAmount / targetAmount) * 100.
   * Capped at 100 for display purposes.
   * Returns 0 when targetAmount is 0.
   */
  percentage: number;
  targetDate: Date | null;
  /** Calendar days until targetDate. null if no targetDate. Negative = overdue. */
  daysRemaining: number | null;
  isCompleted: boolean;
  isOverdue: boolean;
}

// ============================================================
// COMBINED DASHBOARD FINANCIAL SUMMARY
// ============================================================

export interface FinancialDashboardSummary {
  currentMonth: TransactionSummary;
  budgetUtilisation: BudgetUtilisation[];
  savingsGoals: SavingsGoalProgress[];
  recentTransactions: RecentTransaction[];
}

export interface RecentTransaction {
  id: string;
  title: string;
  amount: Prisma.Decimal;
  type: "INCOME" | "EXPENSE";
  categoryName: string;
  paymentMethod: string;
  occurredAt: Date;
}

// ============================================================
// CSV REPORT OPTIONS
// ============================================================

export type ReportTransactionType = "INCOME" | "EXPENSE" | "ALL";
