import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, PiggyBank, Wallet, SlidersHorizontal } from "lucide-react";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import { getFinancialDashboardSummary } from "@/lib/finance/service";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoneyNav } from "@/components/money/money-nav";

export const metadata: Metadata = {
  title: "Money Tracker",
};

export default async function MoneyOverviewPage() {
  const user = await requireAuth();

  const settings = await db.userSettings.findUnique({
    where: { userId: user.id },
    select: { currency: true, timezone: true },
  });

  const currency = settings?.currency ?? "INR";
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const locale = currencyLocale(currency);

  const summary = await getFinancialDashboardSummary(user.id, timezone);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Money Tracker</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Current month financial overview ({currency} • {timezone}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button asChild variant="outline" size="sm">
            <Link href="/settings/modules">
              <SlidersHorizontal className="h-4 w-4" />
              Module Settings
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              Monthly Income
            </CardTitle>
            <ArrowUpRight className="h-4 w-4 text-[#37D99A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {formatCurrency(summary.currentMonth.income, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {summary.currentMonth.incomeCount} entries this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              Monthly Expenses
            </CardTitle>
            <ArrowDownRight className="h-4 w-4 text-[#EF4444]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {formatCurrency(summary.currentMonth.expenses, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              {summary.currentMonth.expenseCount} entries this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              Net Balance
            </CardTitle>
            <Wallet className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {formatCurrency(summary.currentMonth.balance, currency, locale)}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">
              Savings rate: {summary.currentMonth.savingsRate}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              Savings Goals
            </CardTitle>
            <PiggyBank className="h-4 w-4 text-[#9370FF]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {summary.savingsGoals.length}
            </div>
            <p className="mt-1 text-xs text-[#4A5568]">active targets</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
