import type {
  ContributionType,
  PaymentMethod,
  TransactionType,
} from "@prisma/client";

export interface CategoryDTO {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
  isArchived: boolean;
  transactionCount: number;
  createdAt: string;
}

export interface TransactionDTO {
  id: string;
  title: string;
  /** Serialized Decimal string with 2 decimal places, e.g. "1250.00" */
  amount: string;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  categoryIcon?: string;
  categoryColor?: string;
  paymentMethod: PaymentMethod;
  occurredAt: string; // ISO string
  description: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionListResponse {
  transactions: TransactionDTO[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: {
    income: string;
    expenses: string;
    balance: string;
  };
}

export interface BudgetDTO {
  budgetId: string;
  period: string;
  name: string | null;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  categoryId: string | null;
  categoryName: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  limitAmount: string;
  spent: string;
  remaining: string;
  utilisation: number;
  warningThreshold: number;
  isWarning: boolean;
  isOverspent: boolean;
}

export interface SavingsContributionDTO {
  id: string;
  type: ContributionType;
  amount: string;
  date: string; // ISO string
  note: string | null;
  createdAt: string;
}

export interface SavingsGoalDTO {
  goalId: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currentAmount: string;
  remaining: string;
  percentage: number;
  targetDate: string | null;
  daysRemaining: number | null;
  isCompleted: boolean;
  isOverdue: boolean;
  contributions: SavingsContributionDTO[];
}

export interface SerializedCategoryBreakdown {
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  total: string;
  numericTotal: number;
  percentage: number;
  transactionCount: number;
}

export interface AccountSummaryDTO {
  paymentMethod: PaymentMethod;
  label: string;
  income: string;
  expenses: string;
  balance: string;
  transactionCount: number;
}

export interface MoneyOverviewDTO {
  period: string;
  todayStr: string;
  monthStartStr: string;
  monthEndStr: string;
  trendRange: "7d" | "month" | "3m" | "6m";
  selectedAccount: PaymentMethod | "ALL";
  summary: {
    income: string;
    expenses: string;
    balance: string;
    savingsRate: number;
    incomeCount: number;
    expenseCount: number;
  };
  overallBudget: BudgetDTO | null;
  categoryBudgets: BudgetDTO[];
  totalSaved: string;
  savingsGoalCount: number;
  accounts: AccountSummaryDTO[];
  recentTransactions: TransactionDTO[];
  spendingTrend: SerializedDailySpending[];
}

export interface SerializedMonthlyTrend {
  month: string;
  label: string;
  income: string;
  expenses: string;
  savings: string;
  numericIncome: number;
  numericExpenses: number;
  numericSavings: number;
  savingsRate: number;
}

export interface SerializedDailySpending {
  date: string;
  label: string;
  amount: string;
  numericAmount: number;
  transactionCount: number;
}

export interface FinancialAnalyticsDTO {
  fromDate: string;
  toDate: string;
  months: number;
  summary: {
    income: string;
    expenses: string;
    balance: string;
    savings: string;
    savingsRate: number;
    incomeCount: number;
    expenseCount: number;
  };
  monthlyTrend: SerializedMonthlyTrend[];
  dailySpending: SerializedDailySpending[];
  expenseBreakdown: SerializedCategoryBreakdown[];
  incomeBreakdown: SerializedCategoryBreakdown[];
}

export interface DashboardFinanceSummaryDTO {
  currency: string;
  widgets: {
    monthlyIncome: boolean;
    monthlyExpenses: boolean;
    balance: boolean;
    savings: boolean;
    miniChart: boolean;
  };
  income: string;
  expenses: string;
  balance: string;
  savingsRate: number;
  totalSaved: string;
  savingsGoalCount: number;
  miniChart: SerializedDailySpending[];
}
