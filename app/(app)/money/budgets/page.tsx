import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { getCachedUserSettings } from "@/lib/user-settings";
import { getLocalTodayStr } from "@/lib/productivity/dates";
import {
  getSerializedBudgets,
  getUserCategories,
} from "@/lib/finance/queries";
import { BudgetsClient } from "@/components/money/budgets-client";

export const metadata: Metadata = {
  title: "Budgets",
};

export default async function BudgetsPage() {
  const user = await requireAuth();
  const settings = await getCachedUserSettings(user.id);

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const defaultThreshold = settings?.budgetWarningThreshold ?? 80;
  const todayStr = getLocalTodayStr(timezone);
  const period = todayStr.slice(0, 7);

  const [budgets, expenseCategories] = await Promise.all([
    getSerializedBudgets(user.id, period, timezone),
    getUserCategories(user.id, { type: "EXPENSE", includeArchived: false }),
  ]);

  return (
    <BudgetsClient
      initialPeriod={period}
      todayStr={todayStr}
      initialBudgets={budgets}
      expenseCategories={expenseCategories}
      defaultThreshold={defaultThreshold}
      currency={currency}
    />
  );
}
