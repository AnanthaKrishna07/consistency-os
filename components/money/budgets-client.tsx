"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addMonths, format, subMonths } from "date-fns";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyNav } from "./money-nav";
import { currencyLocale, formatCurrency } from "@/lib/finance/decimal";
import type { BudgetDTO, CategoryDTO } from "@/types/money";

interface BudgetsClientProps {
  initialPeriod: string;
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
  const shifted = deltaMonths >= 0 ? addMonths(dt, deltaMonths) : subMonths(dt, -deltaMonths);
  return format(shifted, "yyyy-MM");
}

export function BudgetsClient({
  initialPeriod,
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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [categoryId, setCategoryId] = useState<string>("OVERALL");
  const [limitAmount, setLimitAmount] = useState("");
  const [warningThreshold, setWarningThreshold] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      setErrorMsg("Failed to load budgets for selected month.");
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditingBudget(null);
    const hasOverall = budgets.some((b) => b.categoryId === null);
    setCategoryId(hasOverall ? (expenseCategories[0]?.id ?? "OVERALL") : "OVERALL");
    setLimitAmount("");
    setWarningThreshold("");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(budget: BudgetDTO) {
    setEditingBudget(budget);
    setCategoryId(budget.categoryId ?? "OVERALL");
    setLimitAmount(budget.limitAmount);
    setWarningThreshold(String(budget.warningThreshold));
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const amt = limitAmount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(amt) || parseFloat(amt) <= 0) {
      setFormError("Enter a valid positive budget limit.");
      return;
    }

    let parsedThreshold: number | null = null;
    if (warningThreshold.trim() !== "") {
      const num = Number(warningThreshold);
      if (!Number.isInteger(num) || num < 0 || num > 100) {
        setFormError("Warning threshold must be an integer from 0 to 100.");
        return;
      }
      parsedThreshold = num;
    }

    setSubmitting(true);
    try {
      const url = editingBudget
        ? `/api/money/budgets/${editingBudget.budgetId}`
        : "/api/money/budgets";
      const method = editingBudget ? "PATCH" : "POST";

      const payload = editingBudget
        ? { limitAmount: amt, warningThreshold: parsedThreshold }
        : {
            period,
            categoryId: categoryId === "OVERALL" ? null : categoryId,
            limitAmount: amt,
            warningThreshold: parsedThreshold,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save budget.");
        return;
      }

      setDialogOpen(false);
      await loadPeriod(period);
      router.refresh();
    } catch {
      setFormError("Network error while saving budget.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(budget: BudgetDTO) {
    const label = budget.categoryName ?? "Overall Monthly Budget";
    if (!window.confirm(`Delete budget "${label}" for ${period}?`)) return;

    setBusyId(budget.budgetId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/budgets/${budget.budgetId}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      await loadPeriod(period);
      router.refresh();
    } catch {
      setErrorMsg("Could not delete budget.");
    } finally {
      setBusyId(null);
    }
  }

  const overallBudget = budgets.find((b) => b.categoryId === null) ?? null;
  const categoryBudgets = budgets.filter((b) => b.categoryId !== null);

  function renderStatusBadge(b: BudgetDTO) {
    if (b.isOverspent) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Overspent ({b.utilisation.toFixed(0)}%)
        </Badge>
      );
    }
    if (b.isWarning) {
      return (
        <Badge variant="warning" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Near Limit ({b.utilisation.toFixed(0)}%)
        </Badge>
      );
    }
    return (
      <Badge variant="success" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        On Track ({b.utilisation.toFixed(0)}%)
      </Badge>
    );
  }

  function renderIndicatorClass(b: BudgetDTO): string {
    if (b.isOverspent) return "bg-[#EF4444]";
    if (b.isWarning) return "bg-[#F5A623]";
    return "bg-[#37D99A]";
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Budgets</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Set monthly spending limits and monitor threshold alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Budget
          </Button>
        </div>
      </div>

      {/* Period Picker */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              disabled={loading}
              onClick={() => void loadPeriod(shiftPeriod(period, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-semibold text-[#E2E8F0]">
              {formatPeriodLabel(period)}
            </span>
            <Button
              variant="outline"
              size="icon"
              disabled={loading}
              onClick={() => void loadPeriod(shiftPeriod(period, 1))}
              aria-label="Next month"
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
            className="w-auto"
            aria-label="Jump to month"
          />
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-xl border border-[#1E2630] bg-[#151B23]" />
          <div className="h-32 animate-pulse rounded-xl border border-[#1E2630] bg-[#151B23]" />
        </div>
      ) : budgets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Wallet className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              No budgets set for {formatPeriodLabel(period)}
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              Create an overall monthly budget or category-specific spending caps.
            </p>
            <Button className="mt-4" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create First Budget
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Overall Budget Card */}
          {overallBudget && (
            <Card className="border-[#29D5F2]/30">
              <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">
                      Overall Monthly Budget
                    </CardTitle>
                    {renderStatusBadge(overallBudget)}
                  </div>
                  <p className="mt-1 text-xs text-[#4A5568]">
                    Warning threshold: {overallBudget.warningThreshold}%
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(overallBudget)}
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={busyId === overallBudget.budgetId}
                    onClick={() => void handleDelete(overallBudget)}
                    title="Delete"
                    className="hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-2xl font-bold text-[#E2E8F0]">
                      {formatCurrency(overallBudget.spent, currency, locale)}
                    </span>
                    <span className="ml-2 text-sm text-[#4A5568]">
                      of{" "}
                      {formatCurrency(overallBudget.limitAmount, currency, locale)}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      overallBudget.isOverspent
                        ? "text-[#EF4444]"
                        : "text-[#37D99A]"
                    }`}
                  >
                    {overallBudget.isOverspent
                      ? `Over by ${formatCurrency(overallBudget.remaining.replace("-", ""), currency, locale)}`
                      : `${formatCurrency(overallBudget.remaining, currency, locale)} remaining`}
                  </span>
                </div>

                <Progress
                  value={Math.min(100, overallBudget.utilisation)}
                  className="h-2.5"
                  indicatorClassName={renderIndicatorClass(overallBudget)}
                />
              </CardContent>
            </Card>
          )}

          {/* Category Budgets Grid */}
          {categoryBudgets.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {categoryBudgets.map((b) => (
                <Card key={b.budgetId}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">
                          {b.categoryName}
                        </CardTitle>
                        {renderStatusBadge(b)}
                      </div>
                      <p className="mt-1 text-xs text-[#4A5568]">
                        Alert at {b.warningThreshold}%
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(b)}
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busyId === b.budgetId}
                        onClick={() => void handleDelete(b)}
                        title="Delete"
                        className="hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-2.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-[#E2E8F0]">
                        {formatCurrency(b.spent, currency, locale)}
                        <span className="ml-1.5 font-normal text-[#4A5568]">
                          / {formatCurrency(b.limitAmount, currency, locale)}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          b.isOverspent ? "text-[#EF4444]" : "text-[#A0ADB8]"
                        }`}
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
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingBudget ? "Edit Budget" : "Add Monthly Budget"}
            </DialogTitle>
            <DialogDescription>
              Period: {formatPeriodLabel(period)} ({currency})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {formError}
              </div>
            )}

            {!editingBudget && (
              <div className="space-y-1.5">
                <Label>Scope / Expense Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OVERALL">
                      Overall Monthly Budget
                    </SelectItem>
                    {expenseCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="budget-limit">Monthly Limit ({currency})</Label>
              <Input
                id="budget-limit"
                type="text"
                inputMode="decimal"
                placeholder="10000.00"
                value={limitAmount}
                onChange={(e) => setLimitAmount(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="budget-threshold">
                Warning Threshold % (optional, default {defaultThreshold}%)
              </Label>
              <Input
                id="budget-threshold"
                type="number"
                min={0}
                max={100}
                placeholder={String(defaultThreshold)}
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : editingBudget ? (
                  "Save Changes"
                ) : (
                  "Create Budget"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
