"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addMonths, format, subMonths } from "date-fns";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyNav } from "./money-nav";
import { CategoryIcon } from "./category-badge";
import { MonthlyBudgetCard } from "./monthly-budget-card";
import { BudgetFormDialog } from "./budget-form-dialog";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import type { BudgetDTO, CategoryDTO } from "@/types/money";

interface BudgetsClientProps {
  initialPeriod: string;
  todayStr: string;
  initialBudgets: BudgetDTO[];
  expenseCategories: CategoryDTO[];
  defaultThreshold: number;
  currency: string;
}

function formatPeriodLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return format(new Date(y, m - 1, 1), "MMMM yyyy");
}

function shiftPeriod(period: string, deltaMonths: number): string {
  const [y, m] = period.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  const shifted =
    deltaMonths >= 0 ? addMonths(dt, deltaMonths) : subMonths(dt, -deltaMonths);
  return format(shifted, "yyyy-MM");
}

export function BudgetsClient({
  initialPeriod,
  todayStr,
  initialBudgets,
  expenseCategories,
  defaultThreshold,
  currency,
}: BudgetsClientProps) {
  const router = useRouter();
  const locale = currencyLocale(currency);

  const [period, setPeriod] = useState(initialPeriod);
  const [budgets, setBudgets] = useState<BudgetDTO[]>(initialBudgets);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadPeriod(targetPeriod: string) {
    setPeriod(targetPeriod);
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/budgets?period=${targetPeriod}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { budgets: BudgetDTO[] };
      setBudgets(data.budgets);
    } catch {
      setErrorMsg("Could not load budgets for that month.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/budgets/${deleteTarget.budgetId}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      setDeleteTarget(null);
      await loadPeriod(period);
      router.refresh();
    } catch {
      setErrorMsg("Could not delete budget.");
    } finally {
      setDeleting(false);
    }
  }

  const overallBudget = budgets.find((b) => b.categoryId === null) ?? null;
  const categoryBudgets = budgets.filter((b) => b.categoryId !== null);

  function renderStatusBadge(b: BudgetDTO) {
    if (b.isOverspent) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Budget exceeded ({Math.round(b.utilisation)}%)
        </Badge>
      );
    }
    if (b.utilisation >= 95) {
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Budget almost used ({Math.round(b.utilisation)}%)
        </Badge>
      );
    }
    if (b.isWarning) {
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Approaching budget ({Math.round(b.utilisation)}%)
        </Badge>
      );
    }
    return (
      <Badge variant="success" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        On track ({Math.round(b.utilisation)}%)
      </Badge>
    );
  }

  function renderIndicatorClass(b: BudgetDTO): string {
    if (b.isOverspent) return "bg-[#F08080]";
    if (b.isWarning) return "bg-[#FBBF24]";
    return "bg-[#55D99A]";
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Budgets
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Set a simple monthly limit and see how much you can still spend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button
            type="button"
            onClick={() => {
              setEditingBudget(null);
              setDialogOpen(true);
            }}
            className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add Budget
          </Button>
        </div>
      </div>

      {/* Period Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26344A] bg-[#0A101C] px-4 py-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={loading}
            onClick={() => void loadPeriod(shiftPeriod(period, -1))}
            aria-label="Previous month"
            className="h-8 w-8 text-[#9AA8BE] hover:bg-[#142033] hover:text-[#E7EDF8]"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-[#E7EDF8]">
            {formatPeriodLabel(period)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={loading}
            onClick={() => void loadPeriod(shiftPeriod(period, 1))}
            aria-label="Next month"
            className="h-8 w-8 text-[#9AA8BE] hover:bg-[#142033] hover:text-[#E7EDF8]"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <Input
          type="month"
          value={period}
          onChange={(e) => {
            if (e.target.value) void loadPeriod(e.target.value);
          }}
          className="w-auto border-[#26344A] bg-[#142033]"
          aria-label="Jump to month"
        />
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl border border-[#26344A] bg-[#142033]/50" />
          <div className="h-28 animate-pulse rounded-2xl border border-[#26344A] bg-[#142033]/50" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* A. Prominent Blue-Gradient Overall Monthly Budget */}
          <div className="space-y-2">
            <MonthlyBudgetCard
              budget={overallBudget}
              todayStr={todayStr}
              currency={currency}
              onEditBudget={(b) => {
                setEditingBudget(b);
                setDialogOpen(true);
              }}
              onCreateBudget={() => {
                setEditingBudget(null);
                setDialogOpen(true);
              }}
            />
            {overallBudget && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(overallBudget)}
                  className="inline-flex items-center gap-1 text-xs text-[#9AA8BE] hover:text-[#F08080]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove monthly budget
                </button>
              </div>
            )}
          </div>

          {/* B. Optional Category Budgets */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#E7EDF8]">
                  Category Spending Limits
                </h2>
                <p className="text-xs text-[#9AA8BE]">
                  Optional limits for specific categories like Food or Shopping.
                </p>
              </div>
              {overallBudget && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingBudget(null);
                    setDialogOpen(true);
                  }}
                  className="border-[#26344A] bg-[#142033]"
                >
                  <Plus className="h-4 w-4" />
                  Add Limit
                </Button>
              )}
            </div>

            {categoryBudgets.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setEditingBudget(null);
                  setDialogOpen(true);
                }}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#26344A] bg-[#0A101C] p-8 text-center transition-colors hover:border-[#80ABF5]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142033] text-[#A9C9FF]">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-sm font-medium text-[#E7EDF8]">
                  Add an optional category limit
                </span>
                <span className="text-xs text-[#9AA8BE]">
                  For example: Food ₹5,000 or Transport ₹2,000
                </span>
              </button>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {categoryBudgets.map((b) => (
                  <div
                    key={b.budgetId}
                    className="rounded-2xl border border-[#26344A] bg-[#142033] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon
                          icon={b.categoryIcon}
                          color={b.categoryColor}
                          size="md"
                        />
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#E7EDF8]">
                            {b.name || b.categoryName || "Category Limit"}
                          </h3>
                          <div className="mt-1">{renderStatusBadge(b)}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingBudget(b);
                            setDialogOpen(true);
                          }}
                          aria-label={`Edit ${b.categoryName} budget`}
                          className="h-8 w-8 text-[#9AA8BE] hover:text-[#E7EDF8]"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(b)}
                          aria-label={`Delete ${b.categoryName} budget`}
                          className="h-8 w-8 text-[#9AA8BE] hover:text-[#F08080]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-bold text-[#E7EDF8]">
                        {formatCurrency(b.spent, currency, locale)}{" "}
                        <span className="text-xs font-normal text-[#9AA8BE]">
                          spent of{" "}
                          {formatCurrency(b.limitAmount, currency, locale)}
                        </span>
                      </span>
                      <span
                        className={
                          b.isOverspent
                            ? "text-xs font-semibold text-[#F08080]"
                            : "text-xs font-medium text-[#9AA8BE]"
                        }
                      >
                        {b.isOverspent
                          ? `Over by ${formatCurrency(b.remaining.replace("-", ""), currency, locale)}`
                          : `${formatCurrency(b.remaining, currency, locale)} left`}
                      </span>
                    </div>

                    <Progress
                      value={Math.min(100, b.utilisation)}
                      className="h-2"
                      indicatorClassName={renderIndicatorClass(b)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <BudgetFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        period={period}
        budget={editingBudget}
        hasOverallBudget={!!overallBudget}
        expenseCategories={expenseCategories}
        existingCategoryIds={categoryBudgets
          .map((b) => b.categoryId)
          .filter((id): id is string => !!id)}
        defaultThreshold={defaultThreshold}
        currency={currency}
        onSaved={() => {
          void loadPeriod(period);
          router.refresh();
        }}
      />

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">Remove Budget</DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              Are you sure you want to remove{" "}
              <strong className="text-[#E7EDF8]">
                {deleteTarget?.categoryName ?? "your monthly budget"}
              </strong>{" "}
              for {formatPeriodLabel(period)}? Your transactions will not be
              affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Remove Budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
