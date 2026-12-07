"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import {
  addDecimals,
  currencyLocale,
  formatCurrency,
  serializeDecimal,
  toDecimal,
} from "@/lib/finance/decimal";
import type { SavingsGoalDTO } from "@/types/money";
import type { ContributionType } from "@prisma/client";

interface SavingsClientProps {
  initialGoals: SavingsGoalDTO[];
  currency: string;
  timezone: string;
}

export function SavingsClient({
  initialGoals,
  currency,
  timezone,
}: SavingsClientProps) {
  const router = useRouter();
  const locale = currencyLocale(currency);

  const [goals, setGoals] = useState<SavingsGoalDTO[]>(initialGoals);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalDTO | null>(null);
  const [contribDialogGoal, setContribDialogGoal] =
    useState<SavingsGoalDTO | null>(null);
  const [contribType, setContribType] =
    useState<ContributionType>("CONTRIBUTION");
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoalDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Goal form state
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [targetDateStr, setTargetDateStr] = useState("");
  const [description, setDescription] = useState("");
  const [goalFormError, setGoalFormError] = useState<string | null>(null);
  const [goalSubmitting, setGoalSubmitting] = useState(false);

  // Contribution form state
  const [txAmount, setTxAmount] = useState("");
  const [txDateStr, setTxDateStr] = useState("");
  const [txNote, setTxNote] = useState("");
  const [txError, setTxError] = useState<string | null>(null);
  const [txSubmitting, setTxSubmitting] = useState(false);

  async function refreshGoals() {
    const res = await fetch("/api/money/savings", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { goals: SavingsGoalDTO[] };
      setGoals(data.goals);
    }
    router.refresh();
  }

  function openCreateGoal() {
    setEditingGoal(null);
    setName("");
    setTargetAmount("");
    setTargetDateStr("");
    setDescription("");
    setGoalFormError(null);
    setGoalDialogOpen(true);
  }

  function openEditGoal(goal: SavingsGoalDTO) {
    setEditingGoal(goal);
    setName(goal.name);
    setTargetAmount(goal.targetAmount);
    setTargetDateStr(
      goal.targetDate
        ? format(toZonedTime(new Date(goal.targetDate), timezone), "yyyy-MM-dd")
        : ""
    );
    setDescription(goal.description ?? "");
    setGoalFormError(null);
    setGoalDialogOpen(true);
  }

  function openContribDialog(goal: SavingsGoalDTO, type: ContributionType) {
    setContribDialogGoal(goal);
    setContribType(type);
    setTxAmount("");
    setTxDateStr(format(toZonedTime(new Date(), timezone), "yyyy-MM-dd"));
    setTxNote("");
    setTxError(null);
  }

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    setGoalFormError(null);

    const amt = targetAmount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(amt) || parseFloat(amt) <= 0) {
      setGoalFormError("Target amount must be a positive number.");
      return;
    }

    let targetIso: string | null = null;
    if (targetDateStr) {
      const [y, m, d] = targetDateStr.split("-").map(Number);
      targetIso = fromZonedTime(
        new Date(y, m - 1, d, 12, 0, 0),
        timezone
      ).toISOString();
    }

    setGoalSubmitting(true);
    try {
      const url = editingGoal
        ? `/api/money/savings/${editingGoal.goalId}`
        : "/api/money/savings";
      const method = editingGoal ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          name: name.trim(),
          targetAmount: amt,
          targetDate: targetIso,
          description: description.trim() || null,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setGoalFormError(data.error ?? "Failed to save savings goal.");
        return;
      }

      setGoalDialogOpen(false);
      await refreshGoals();
    } catch {
      setGoalFormError("Network error while saving savings goal.");
    } finally {
      setGoalSubmitting(false);
    }
  }

  async function handleSaveContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!contribDialogGoal) return;
    setTxError(null);

    const amt = txAmount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(amt) || parseFloat(amt) <= 0) {
      setTxError("Amount must be a positive number.");
      return;
    }

    const [y, m, d] = txDateStr.split("-").map(Number);
    const dateIso = fromZonedTime(
      new Date(y, m - 1, d, 12, 0, 0),
      timezone
    ).toISOString();

    setTxSubmitting(true);
    try {
      const res = await fetch(
        `/api/money/savings/${contribDialogGoal.goalId}/contributions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            type: contribType,
            amount: amt,
            date: dateIso,
            note: txNote.trim() || null,
          }),
        }
      );

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setTxError(data.error ?? "Failed to record savings entry.");
        return;
      }

      setContribDialogGoal(null);
      await refreshGoals();
    } catch {
      setTxError("Network error while recording savings entry.");
    } finally {
      setTxSubmitting(false);
    }
  }

  async function handleConfirmDeleteGoal() {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/savings/${deleteTarget.goalId}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      setDeleteTarget(null);
      await refreshGoals();
    } catch {
      setErrorMsg("Could not delete savings goal.");
    } finally {
      setDeleting(false);
    }
  }

  const totalSaved = goals.reduce(
    (acc, g) => addDecimals(acc, g.currentAmount),
    toDecimal(0)
  );
  const totalTarget = goals.reduce(
    (acc, g) => addDecimals(acc, g.targetAmount),
    toDecimal(0)
  );
  const completedCount = goals.filter((g) => g.isCompleted).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-12">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E7EDF8]">
            Savings Goals
          </h1>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Set savings targets and watch your progress grow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button
            type="button"
            onClick={openCreateGoal}
            className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            New Savings Goal
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <p className="text-xs font-medium text-[#9AA8BE]">Total Saved</p>
          <p className="mt-2 text-2xl font-bold text-[#55D99A]">
            {formatCurrency(serializeDecimal(totalSaved), currency, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <p className="text-xs font-medium text-[#9AA8BE]">Savings Target</p>
          <p className="mt-2 text-2xl font-bold text-[#E7EDF8]">
            {formatCurrency(serializeDecimal(totalTarget), currency, locale)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#26344A] bg-[#142033] p-4">
          <p className="text-xs font-medium text-[#9AA8BE]">Goals Completed</p>
          <p className="mt-2 text-2xl font-bold text-[#A9C9FF]">
            {completedCount} / {goals.length}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#F08080]/40 bg-[#F08080]/10 px-4 py-2.5 text-sm text-[#F08080]">
          {errorMsg}
        </div>
      )}

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26344A] bg-[#0A101C] px-6 py-12 text-center">
          <PiggyBank className="h-10 w-10 text-[#9AA8BE]" />
          <p className="mt-3 text-base font-semibold text-[#E7EDF8]">
            No savings goals yet
          </p>
          <p className="mt-1 text-sm text-[#9AA8BE]">
            Create a savings goal and track your progress — like a New Phone,
            Emergency Fund, or Vacation.
          </p>
          <Button
            type="button"
            onClick={openCreateGoal}
            className="mt-4 bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
          >
            <Plus className="h-4 w-4" />
            Create Savings Goal
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {goals.map((goal) => (
            <div
              key={goal.goalId}
              className="flex flex-col justify-between rounded-2xl border border-[#26344A] bg-[#142033] p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[#E7EDF8]">
                        {goal.name}
                      </h2>
                      {goal.isCompleted ? (
                        <Badge variant="success" className="gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Completed
                        </Badge>
                      ) : goal.isOverdue ? (
                        <Badge variant="destructive">Past target date</Badge>
                      ) : (
                        <Badge variant="default">
                          {goal.percentage.toFixed(0)}%
                        </Badge>
                      )}
                    </div>
                    {goal.description && (
                      <p className="mt-1 text-sm text-[#9AA8BE]">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Edit ${goal.name}`}
                      className="h-8 w-8 text-[#9AA8BE] hover:text-[#E7EDF8]"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(goal)}
                      aria-label={`Delete ${goal.name}`}
                      className="h-8 w-8 text-[#9AA8BE] hover:text-[#F08080]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-[#E7EDF8]">
                    {formatCurrency(goal.currentAmount, currency, locale)} saved
                    out of {formatCurrency(goal.targetAmount, currency, locale)}
                  </p>
                  {!goal.isCompleted && (
                    <p className="mt-0.5 text-xs text-[#9AA8BE]">
                      {formatCurrency(goal.remaining, currency, locale)} left to
                      reach your goal
                    </p>
                  )}
                </div>

                <Progress
                  value={goal.percentage}
                  className="h-2.5"
                  indicatorClassName={
                    goal.isCompleted ? "bg-[#55D99A]" : "bg-[#80ABF5]"
                  }
                />

                {goal.targetDate && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#9AA8BE]">
                    <Calendar className="h-3.5 w-3.5" />
                    Target date:{" "}
                    {format(
                      toZonedTime(new Date(goal.targetDate), timezone),
                      "MMM d, yyyy"
                    )}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openContribDialog(goal, "CONTRIBUTION")}
                    className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5] font-semibold"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    Add Savings
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={toDecimal(goal.currentAmount).isZero()}
                    onClick={() => openContribDialog(goal, "WITHDRAWAL")}
                    className="border-[#26344A]"
                  >
                    <ArrowDownRight className="h-4 w-4" />
                    Withdraw
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#26344A] pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9AA8BE]">
                  History
                </p>
                {goal.contributions.length === 0 ? (
                  <p className="text-xs text-[#9AA8BE]">
                    No savings added yet.
                  </p>
                ) : (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto">
                    {goal.contributions.slice(0, 6).map((c) => {
                      const isDeposit = c.type === "CONTRIBUTION";
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded-lg bg-[#0A101C] px-3 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-[#E7EDF8]">
                              {format(
                                toZonedTime(new Date(c.date), timezone),
                                "MMM d, yyyy"
                              )}
                            </span>
                            {c.note && (
                              <span className="ml-2 truncate text-[#9AA8BE]">
                                • {c.note}
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-semibold tabular-nums ${
                              isDeposit ? "text-[#55D99A]" : "text-[#F08080]"
                            }`}
                          >
                            {isDeposit ? "+" : "−"}
                            {formatCurrency(c.amount, currency, locale)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Goal Dialog */}
      <Dialog open={goalDialogOpen} onOpenChange={setGoalDialogOpen}>
        <DialogContent className="border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">
              {editingGoal ? "Edit Savings Goal" : "New Savings Goal"}
            </DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              Set a clear target in {currency}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGoal} className="space-y-4">
            {goalFormError && (
              <div className="rounded-lg border border-[#F08080]/40 bg-[#F08080]/10 px-3 py-2 text-sm text-[#F08080]">
                {goalFormError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sg-name" className="text-[#E7EDF8]">
                Goal Name
              </Label>
              <Input
                id="sg-name"
                placeholder="e.g., Emergency Fund, New Phone, Vacation"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="border-[#26344A] bg-[#142033]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sg-target" className="text-[#E7EDF8]">
                  Target Amount ({currency})
                </Label>
                <Input
                  id="sg-target"
                  type="text"
                  inputMode="decimal"
                  placeholder="50000"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  required
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sg-date" className="text-[#E7EDF8]">
                  Target Date (optional)
                </Label>
                <Input
                  id="sg-date"
                  type="date"
                  value={targetDateStr}
                  onChange={(e) => setTargetDateStr(e.target.value)}
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sg-desc" className="text-[#E7EDF8]">
                Note (optional)
              </Label>
              <Textarea
                id="sg-desc"
                placeholder="What are you saving for?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="border-[#26344A] bg-[#142033]"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGoalDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={goalSubmitting}
                className="bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
              >
                {goalSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingGoal ? "Save Changes" : "Create Goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Contribution / Withdrawal Dialog */}
      <Dialog
        open={!!contribDialogGoal}
        onOpenChange={(open) => {
          if (!open) setContribDialogGoal(null);
        }}
      >
        <DialogContent className="border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">
              {contribType === "CONTRIBUTION"
                ? `Add savings to ${contribDialogGoal?.name ?? ""}`
                : `Withdraw from ${contribDialogGoal?.name ?? ""}`}
            </DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              Saved so far:{" "}
              {contribDialogGoal
                ? formatCurrency(
                    contribDialogGoal.currentAmount,
                    currency,
                    locale
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveContribution} className="space-y-4">
            {txError && (
              <div className="rounded-lg border border-[#F08080]/40 bg-[#F08080]/10 px-3 py-2 text-sm text-[#F08080]">
                {txError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="contrib-amt" className="text-[#E7EDF8]">
                  Amount ({currency})
                </Label>
                <Input
                  id="contrib-amt"
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  required
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contrib-date" className="text-[#E7EDF8]">
                  Date
                </Label>
                <Input
                  id="contrib-date"
                  type="date"
                  value={txDateStr}
                  onChange={(e) => setTxDateStr(e.target.value)}
                  required
                  className="border-[#26344A] bg-[#142033]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contrib-note" className="text-[#E7EDF8]">
                Note (optional)
              </Label>
              <Input
                id="contrib-note"
                placeholder="e.g., Monthly savings"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                maxLength={500}
                className="border-[#26344A] bg-[#142033]"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContribDialogGoal(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={contribType === "WITHDRAWAL" ? "destructive" : "default"}
                disabled={txSubmitting}
                className={
                  contribType === "CONTRIBUTION"
                    ? "bg-[#A9C9FF] text-[#05060B] hover:bg-[#80ABF5]"
                    : undefined
                }
              >
                {txSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {contribType === "CONTRIBUTION" ? "Add Savings" : "Withdraw"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="border-[#26344A] bg-[#0A101C]">
          <DialogHeader>
            <DialogTitle className="text-[#E7EDF8]">
              Delete Savings Goal
            </DialogTitle>
            <DialogDescription className="text-[#9AA8BE]">
              Delete &ldquo;{deleteTarget?.name}&rdquo; and its savings history?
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
              onClick={() => void handleConfirmDeleteGoal()}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete Goal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
