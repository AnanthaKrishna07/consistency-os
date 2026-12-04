"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  Plus,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Pencil,
  Trash2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [busyId, setBusyId] = useState<string | null>(null);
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
      setGoalFormError("Target amount must be a positive decimal.");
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
      setTxError("Amount must be a positive decimal.");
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
        setTxError(data.error ?? "Failed to record entry.");
        return;
      }

      setContribDialogGoal(null);
      await refreshGoals();
    } catch {
      setTxError("Network error while recording contribution.");
    } finally {
      setTxSubmitting(false);
    }
  }

  async function handleDeleteGoal(goal: SavingsGoalDTO) {
    if (
      !window.confirm(
        `Delete savings goal "${goal.name}" and its contribution history?`
      )
    ) {
      return;
    }

    setBusyId(goal.goalId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/money/savings/${goal.goalId}`, {
        method: "DELETE",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      await refreshGoals();
    } catch {
      setErrorMsg("Could not delete savings goal.");
    } finally {
      setBusyId(null);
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Savings Goals</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Build dedicated reserves with atomic contribution and withdrawal logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MoneyNav />
          <Button onClick={openCreateGoal}>
            <Plus className="h-4 w-4" />
            New Savings Goal
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Total Saved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#37D99A]">
              {formatCurrency(serializeDecimal(totalSaved), currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Combined Targets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {formatCurrency(serializeDecimal(totalTarget), currency, locale)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Goals Reached
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#29D5F2]">
              {completedCount} / {goals.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <PiggyBank className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              No savings goals yet
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              Start an emergency fund, travel reserve, or big purchase target.
            </p>
            <Button className="mt-4" onClick={openCreateGoal}>
              <Plus className="h-4 w-4" />
              Create Savings Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {goals.map((goal) => {
            const busy = busyId === goal.goalId;

            return (
              <Card key={goal.goalId} className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">{goal.name}</CardTitle>
                      {goal.isCompleted ? (
                        <Badge variant="success" className="gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Reached
                        </Badge>
                      ) : goal.isOverdue ? (
                        <Badge variant="destructive">Overdue</Badge>
                      ) : (
                        <Badge variant="default">
                          {goal.percentage.toFixed(0)}%
                        </Badge>
                      )}
                    </div>
                    {goal.description && (
                      <p className="mt-1 text-sm text-[#A0ADB8]">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditGoal(goal)}
                      title="Edit goal"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      onClick={() => void handleDeleteGoal(goal)}
                      title="Delete goal"
                      className="hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="text-2xl font-bold text-[#E2E8F0]">
                          {formatCurrency(goal.currentAmount, currency, locale)}
                        </span>
                        <span className="ml-2 text-sm text-[#4A5568]">
                          of{" "}
                          {formatCurrency(goal.targetAmount, currency, locale)}
                        </span>
                      </div>
                      {!goal.isCompleted && (
                        <span className="text-xs text-[#A0ADB8]">
                          {formatCurrency(goal.remaining, currency, locale)} to go
                        </span>
                      )}
                    </div>

                    <Progress
                      value={goal.percentage}
                      className="h-2.5"
                      indicatorClassName={
                        goal.isCompleted ? "bg-[#37D99A]" : "bg-[#29D5F2]"
                      }
                    />

                    {goal.targetDate && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#4A5568]">
                        <Calendar className="h-3.5 w-3.5" />
                        Target:{" "}
                        {format(
                          toZonedTime(new Date(goal.targetDate), timezone),
                          "MMM d, yyyy"
                        )}
                        {goal.daysRemaining !== null &&
                          ` (${goal.daysRemaining >= 0 ? `${goal.daysRemaining}d left` : `${Math.abs(goal.daysRemaining)}d past`})`}
                      </p>
                    )}

                    {/* Action buttons */}
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() =>
                          openContribDialog(goal, "CONTRIBUTION")
                        }
                      >
                        <ArrowUpRight className="h-4 w-4" />
                        Contribute
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={toDecimal(goal.currentAmount).isZero()}
                        onClick={() => openContribDialog(goal, "WITHDRAWAL")}
                      >
                        <ArrowDownRight className="h-4 w-4" />
                        Withdraw
                      </Button>
                    </div>
                  </div>

                  {/* Contribution History */}
                  <div className="space-y-2 border-t border-[#1E2630] pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5568]">
                      Recent Activity
                    </p>
                    {goal.contributions.length === 0 ? (
                      <p className="text-xs text-[#4A5568]">
                        No contributions recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {goal.contributions.slice(0, 6).map((c) => {
                          const isDeposit = c.type === "CONTRIBUTION";
                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between rounded-md bg-[#11151B] px-3 py-1.5 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="text-[#E2E8F0]">
                                  {format(
                                    toZonedTime(new Date(c.date), timezone),
                                    "MMM d, yyyy"
                                  )}
                                </span>
                                {c.note && (
                                  <span className="ml-2 text-[#4A5568] truncate">
                                    • {c.note}
                                  </span>
                                )}
                              </div>
                              <span
                                className={`font-semibold tabular-nums ${
                                  isDeposit
                                    ? "text-[#37D99A]"
                                    : "text-[#EF4444]"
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
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Dialog */}
      <Dialog open={goalDialogOpen} onOpenChange={setGoalDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGoal ? "Edit Savings Goal" : "New Savings Goal"}
            </DialogTitle>
            <DialogDescription>
              Set a savings target in {currency}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGoal} className="space-y-4">
            {goalFormError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {goalFormError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sg-name">Goal Name</Label>
              <Input
                id="sg-name"
                placeholder="e.g., Emergency Fund"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sg-target">Target Amount ({currency})</Label>
                <Input
                  id="sg-target"
                  type="text"
                  inputMode="decimal"
                  placeholder="100000.00"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sg-date">Target Date (optional)</Label>
                <Input
                  id="sg-date"
                  type="date"
                  value={targetDateStr}
                  onChange={(e) => setTargetDateStr(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sg-desc">Description (optional)</Label>
              <Textarea
                id="sg-desc"
                placeholder="Notes about this savings target..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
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
              <Button type="submit" disabled={goalSubmitting}>
                {goalSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : editingGoal ? (
                  "Save Changes"
                ) : (
                  "Create Goal"
                )}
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {contribType === "CONTRIBUTION"
                ? `Contribute to ${contribDialogGoal?.name ?? ""}`
                : `Withdraw from ${contribDialogGoal?.name ?? ""}`}
            </DialogTitle>
            <DialogDescription>
              Current balance:{" "}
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
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {txError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="contrib-amt">Amount ({currency})</Label>
                <Input
                  id="contrib-amt"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="contrib-date">Date</Label>
                <Input
                  id="contrib-date"
                  type="date"
                  value={txDateStr}
                  onChange={(e) => setTxDateStr(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contrib-note">Note (optional)</Label>
              <Input
                id="contrib-note"
                placeholder="e.g., Monthly transfer"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                maxLength={500}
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
              >
                {txSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recording...
                  </>
                ) : contribType === "CONTRIBUTION" ? (
                  "Record Contribution"
                ) : (
                  "Record Withdrawal"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
