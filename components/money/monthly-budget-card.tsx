"use client";

import { differenceInCalendarDays, format } from "date-fns";
import { Pencil, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  currencyLocale,
  formatCurrency,
  safeDivide,
  toDecimal,
} from "@/lib/finance/decimal";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import type { BudgetDTO } from "@/types/money";

interface MonthlyBudgetCardProps {
  budget: BudgetDTO | null;
  todayStr: string;
  currency: string;
  onEditBudget?: (budget: BudgetDTO) => void;
  onCreateBudget?: () => void;
}

export function MonthlyBudgetCard({
  budget,
  todayStr,
  currency,
  onEditBudget,
  onCreateBudget,
}: MonthlyBudgetCardProps) {
  const locale = currencyLocale(currency);

  if (!budget) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#26344A] bg-[#0A101C]">
        <div
          className="p-5 sm:p-6"
          style={{
            background:
              "linear-gradient(135deg, #A9C9FF 0%, #7BA7F7 55%, #5584DF 100%)",
            color: "#071122",
          }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-2.5 py-0.5 text-xs font-semibold">
                <Wallet className="h-3.5 w-3.5" />
                Monthly Budget
              </div>
              <h2 className="text-xl font-bold tracking-tight">
                Set your monthly budget
              </h2>
              <p className="text-sm font-medium opacity-80">
                Choose how much you want to spend this month.
              </p>
            </div>
            {onCreateBudget && (
              <Button
                type="button"
                onClick={onCreateBudget}
                className="bg-[#0A101C] text-[#E7EDF8] hover:bg-[#142033] shrink-0"
              >
                <Plus className="h-4 w-4" />
                Create Budget
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const startDateObj = parseLocalDateStr(budget.startDate);
  const endDateObj = parseLocalDateStr(budget.endDate);
  const todayObj = parseLocalDateStr(todayStr);

  const startLabel = format(startDateObj, "d MMM");
  const endLabel = format(endDateObj, "d MMM");

  const remainingDec = toDecimal(budget.remaining);
  const isPositiveRemaining = remainingDec.greaterThan(0);

  // Days remaining inclusive of today when inside the active budget window
  const totalDays = Math.max(
    1,
    differenceInCalendarDays(endDateObj, startDateObj) + 1
  );
  const isWithinWindow =
    todayStr >= budget.startDate && todayStr <= budget.endDate;
  const daysRemainingInclusive = isWithinWindow
    ? Math.max(1, differenceInCalendarDays(endDateObj, todayObj) + 1)
    : todayStr < budget.startDate
      ? totalDays
      : 0;

  const elapsedPct = isWithinWindow
    ? Math.min(
        96,
        Math.max(
          4,
          Math.round(
            ((differenceInCalendarDays(todayObj, startDateObj) + 0.5) /
              totalDays) *
              100
          )
        )
      )
    : null;

  const suggestedDaily =
    isPositiveRemaining && daysRemainingInclusive > 0
      ? safeDivide(remainingDec, daysRemainingInclusive)
      : null;

  const usedPctLabel =
    budget.utilisation > 0 && budget.utilisation < 1
      ? "< 1%"
      : `${Math.round(budget.utilisation)}%`;

  const barWidth = Math.min(100, Math.max(0, budget.utilisation));
  const barFillClass = budget.isOverspent
    ? "bg-[#F08080]"
    : budget.isWarning
      ? "bg-[#FBBF24]"
      : "bg-[#80ABF5]";

  return (
    <div className="overflow-hidden rounded-2xl border border-[#26344A] bg-[#0A101C] shadow-lg shadow-black/25">
      {/* Blue Gradient Header */}
      <div
        className="p-5 sm:p-6"
        style={{
          background:
            "linear-gradient(135deg, #A9C9FF 0%, #7BA7F7 55%, #5584DF 100%)",
          color: "#071122",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider opacity-75">
              {budget.name || "Monthly Budget"}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {budget.isOverspent ? (
                <span className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Over by{" "}
                  {formatCurrency(
                    budget.remaining.replace("-", ""),
                    currency,
                    locale
                  )}
                </span>
              ) : (
                <span className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {formatCurrency(budget.remaining, currency, locale)}
                </span>
              )}
              <span className="text-sm font-semibold opacity-80">
                {budget.isOverspent ? "above" : "left of"}{" "}
                {formatCurrency(budget.limitAmount, currency, locale)}
              </span>
            </div>
            <p className="text-xs font-semibold opacity-80">
              {formatCurrency(budget.spent, currency, locale)} spent •{" "}
              {formatCurrency(budget.limitAmount, currency, locale)} total budget
            </p>
          </div>

          {onEditBudget && (
            <button
              type="button"
              onClick={() => onEditBudget(budget)}
              aria-label="Edit monthly budget"
              title="Edit Budget"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/15 text-[#071122] transition-colors hover:bg-black/25"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Navy Progress & Daily Guidance Footer */}
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-xs font-medium text-[#9AA8BE]">
            {startLabel}
          </span>

          <div className="relative flex-1 pt-4 pb-1">
            {elapsedPct !== null && (
              <div
                className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                style={{ left: `${elapsedPct}%` }}
              >
                <span className="rounded-full bg-[#E7EDF8] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#05060B]">
                  Today
                </span>
              </div>
            )}

            <div className="relative h-6 w-full overflow-hidden rounded-full border border-[#26344A] bg-[#142033]">
              <div
                className={`h-full rounded-full transition-all ${barFillClass}`}
                style={{ width: `${barWidth}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[#E7EDF8] drop-shadow">
                {usedPctLabel}
              </span>
            </div>
          </div>

          <span className="shrink-0 text-xs font-medium text-[#9AA8BE]">
            {endLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA8BE]">
          <span>
            {budget.isOverspent
              ? "You have exceeded your monthly spending limit."
              : budget.isWarning
                ? `${Math.round(budget.utilisation)}% of your budget used — approaching your limit.`
                : `${usedPctLabel} of your budget used.`}
          </span>

          {suggestedDaily ? (
            <span className="font-semibold text-[#A9C9FF]">
              Suggested daily spending:{" "}
              {formatCurrency(suggestedDaily, currency, locale)}/day for{" "}
              {daysRemainingInclusive}{" "}
              {daysRemainingInclusive === 1 ? "more day" : "more days"}
            </span>
          ) : todayStr > budget.endDate ? (
            <span>Budget period ended</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
