"use client";

import { useEffect, useState } from "react";
import { endOfMonth, format } from "date-fns";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BudgetDTO, CategoryDTO } from "@/types/money";

interface BudgetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: string;
  budget?: BudgetDTO | null;
  hasOverallBudget: boolean;
  expenseCategories: CategoryDTO[];
  existingCategoryIds: string[];
  defaultThreshold: number;
  currency: string;
  onSaved: () => void;
}

export function BudgetFormDialog({
  open,
  onOpenChange,
  period,
  budget,
  hasOverallBudget,
  expenseCategories,
  existingCategoryIds,
  defaultThreshold,
  currency,
  onSaved,
}: BudgetFormDialogProps) {
  const isEditing = !!budget;

  const [categoryId, setCategoryId] = useState("OVERALL");
  const [limitAmount, setLimitAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [name, setName] = useState("");
  const [warningThreshold, setWarningThreshold] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const [y, m] = period.split("-").map(Number);
    const defaultStart = format(new Date(y, m - 1, 1), "yyyy-MM-dd");
    const defaultEnd = format(endOfMonth(new Date(y, m - 1, 1)), "yyyy-MM-dd");

    if (budget) {
      setCategoryId(budget.categoryId ?? "OVERALL");
      setLimitAmount(budget.limitAmount);
      setStartDate(budget.startDate || defaultStart);
      setEndDate(budget.endDate || defaultEnd);
      setName(budget.name ?? "");
      setWarningThreshold(String(budget.warningThreshold));
      setShowMore(Boolean(budget.name || budget.warningThreshold !== defaultThreshold));
    } else {
      const availableCats = expenseCategories.filter(
        (c) => !existingCategoryIds.includes(c.id)
      );
      setCategoryId(
        hasOverallBudget
          ? (availableCats[0]?.id ?? "OVERALL")
          : "OVERALL"
      );
      setLimitAmount("");
      setStartDate(defaultStart);
      setEndDate(defaultEnd);
      setName("");
      setWarningThreshold("");
      setShowMore(false);
    }
  }, [
    open,
    period,
    budget,
    hasOverallBudget,
    expenseCategories,
    existingCategoryIds,
    defaultThreshold,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const amt = limitAmount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(amt) || parseFloat(amt) <= 0) {
      setError("Please enter a positive budget amount.");
      return;
    }

    if (!startDate || !endDate) {
      setError("Please select both start and end dates.");
      return;
    }
    if (startDate > endDate) {
      setError("Start date must be on or before end date.");
      return;
    }

    let parsedThreshold: number | null = null;
    if (warningThreshold.trim() !== "") {
      const num = Number(warningThreshold);
      if (!Number.isInteger(num) || num < 0 || num > 100) {
        setError("Alert threshold must be a whole number from 0 to 100.");
        return;
      }
      parsedThreshold = num;
    }

    setSubmitting(true);
    try {
      const url = isEditing
        ? `/api/money/budgets/${budget.budgetId}`
        : "/api/money/budgets";
      const method = isEditing ? "PATCH" : "POST";

      const payload = isEditing
        ? {
            limitAmount: amt,
            startDate,
            endDate,
            name: name.trim() || null,
            warningThreshold: parsedThreshold,
          }
        : {
            period,
            categoryId: categoryId === "OVERALL" ? null : categoryId,
            limitAmount: amt,
            startDate,
            endDate,
            name: name.trim() || null,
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
        setError(data.error ?? "Failed to save budget.");
        return;
      }

      onOpenChange(false);
      onSaved();
    } catch {
      setError("Network error while saving budget.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-[#26344A] bg-[#0A101C]">
        <DialogHeader>
          <DialogTitle className="text-[#E7EDF8]">
            {isEditing ? "Edit Budget" : "Set Spending Limit"}
          </DialogTitle>
          <DialogDescription className="text-[#9AA8BE]">
            How much do you want to spend this month?
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[#F08080]/40 bg-[#F08080]/10 px-3 py-2 text-sm text-[#F08080]">
              {error}
            </div>
          )}

          {!isEditing && (
            <div className="space-y-1.5">
              <Label className="text-[#E7EDF8]">Budget For</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="border-[#26344A] bg-[#142033]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!hasOverallBudget && (
                    <SelectItem value="OVERALL">
                      Overall Monthly Budget
                    </SelectItem>
                  )}
                  {expenseCategories.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      disabled={existingCategoryIds.includes(c.id)}
                    >
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="budget-limit" className="text-[#E7EDF8]">
              Budget Amount ({currency})
            </Label>
            <Input
              id="budget-limit"
              type="text"
              inputMode="decimal"
              placeholder="e.g., 60000"
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              required
              className="border-[#26344A] bg-[#142033] text-lg font-bold text-[#E7EDF8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="budget-start" className="text-[#E7EDF8]">
                Start Date
              </Label>
              <Input
                id="budget-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="border-[#26344A] bg-[#142033]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget-end" className="text-[#E7EDF8]">
                End Date
              </Label>
              <Input
                id="budget-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="border-[#26344A] bg-[#142033]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMore((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A9C9FF] hover:underline"
          >
            {showMore ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Hide More Options
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                More Options (name, alert threshold)
              </>
            )}
          </button>

          {showMore && (
            <div className="space-y-3 rounded-xl border border-[#26344A] bg-[#142033]/50 p-3">
              <div className="space-y-1.5">
                <Label htmlFor="budget-name" className="text-xs text-[#9AA8BE]">
                  Budget Name (optional)
                </Label>
                <Input
                  id="budget-name"
                  placeholder="e.g., Monthly Living Expenses"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="budget-threshold" className="text-xs text-[#9AA8BE]">
                  Alert threshold % (default: {defaultThreshold}%)
                </Label>
                <Input
                  id="budget-threshold"
                  type="number"
                  min={0}
                  max={100}
                  placeholder={String(defaultThreshold)}
                  value={warningThreshold}
                  onChange={(e) => setWarningThreshold(e.target.value)}
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Save Budget"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
