"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus,
  Trophy,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  Calendar,
  Flame,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { GoalDTO, HabitDTO } from "@/types/productivity";
import type { GoalStatus, GoalType } from "@prisma/client";

interface GoalsClientProps {
  initialGoals: GoalDTO[];
  habits: HabitDTO[];
  timezone: string;
}

const STATUS_BADGES: Record<
  GoalStatus,
  { label: string; variant: "default" | "success" | "secondary" }
> = {
  IN_PROGRESS: { label: "In Progress", variant: "default" },
  COMPLETED: { label: "Completed", variant: "success" },
  ABANDONED: { label: "Abandoned", variant: "secondary" },
};

const TYPE_LABELS: Record<GoalType, string> = {
  WEEKLY: "Weekly",
  PERSONAL: "Personal",
  LONGTERM: "Long-term",
};

export function GoalsClient({
  initialGoals,
  habits,
  timezone,
}: GoalsClientProps) {
  const router = useRouter();
  const [goals, setGoals] = useState<GoalDTO[]>(initialGoals);
  const [typeFilter, setTypeFilter] = useState<"ALL" | GoalType>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | GoalStatus>(
    "IN_PROGRESS"
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goalType, setGoalType] = useState<GoalType>("PERSONAL");
  const [dueDateStr, setDueDateStr] = useState("");
  const [linkedHabitIds, setLinkedHabitIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function refreshGoals() {
    const res = await fetch("/api/goals", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { goals: GoalDTO[] };
      setGoals(data.goals);
    }
    router.refresh();
  }

  function openCreate() {
    setEditingGoal(null);
    setTitle("");
    setDescription("");
    setGoalType("PERSONAL");
    setDueDateStr("");
    setLinkedHabitIds([]);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(goal: GoalDTO) {
    setEditingGoal(goal);
    setTitle(goal.title);
    setDescription(goal.description ?? "");
    setGoalType(goal.type);
    setDueDateStr(
      goal.dueDate
        ? format(toZonedTime(new Date(goal.dueDate), timezone), "yyyy-MM-dd")
        : ""
    );
    setLinkedHabitIds(goal.habits.map((h) => h.id));
    setFormError(null);
    setDialogOpen(true);
  }

  function toggleLinkedHabit(habitId: string) {
    setLinkedHabitIds((prev) =>
      prev.includes(habitId)
        ? prev.filter((id) => id !== habitId)
        : [...prev, habitId]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Goal title is required.");
      return;
    }

    let dueDateIso: string | null = null;
    if (dueDateStr) {
      const [y, m, d] = dueDateStr.split("-").map(Number);
      dueDateIso = fromZonedTime(
        new Date(y, m - 1, d, 23, 59, 0),
        timezone
      ).toISOString();
    }

    setSubmitting(true);
    try {
      const url = editingGoal ? `/api/goals/${editingGoal.id}` : "/api/goals";
      const method = editingGoal ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          type: goalType,
          dueDate: dueDateIso,
          habitIds: linkedHabitIds,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save goal.");
        return;
      }

      setDialogOpen(false);
      await refreshGoals();
    } catch {
      setFormError("Network error while saving goal.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(goal: GoalDTO, status: GoalStatus) {
    setBusyId(goal.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed");
      await refreshGoals();
    } catch {
      setErrorMsg("Could not update goal status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(goal: GoalDTO) {
    if (!window.confirm(`Delete goal "${goal.title}"?`)) return;
    setBusyId(goal.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/goals/${goal.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      await refreshGoals();
    } catch {
      setErrorMsg("Could not delete goal.");
    } finally {
      setBusyId(null);
    }
  }

  const filteredGoals = goals.filter((g) => {
    if (typeFilter !== "ALL" && g.type !== typeFilter) return false;
    if (statusFilter !== "ALL" && g.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Goals</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Set weekly, personal, and long-term goals powered by daily habits.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Goal
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "ALL" | GoalStatus)}
        >
          <TabsList>
            <TabsTrigger value="IN_PROGRESS">Active</TabsTrigger>
            <TabsTrigger value="COMPLETED">Completed</TabsTrigger>
            <TabsTrigger value="ABANDONED">Abandoned</TabsTrigger>
            <TabsTrigger value="ALL">All</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="w-full sm:w-44">
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as "ALL" | GoalType)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="WEEKLY">Weekly</SelectItem>
              <SelectItem value="PERSONAL">Personal</SelectItem>
              <SelectItem value="LONGTERM">Long-term</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Goals Grid */}
      {filteredGoals.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Trophy className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              No matching goals
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              Create a goal and connect habits to track your consistency.
            </p>
            <Button className="mt-4" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredGoals.map((goal) => {
            const statusMeta = STATUS_BADGES[goal.status];
            const busy = busyId === goal.id;
            return (
              <Card key={goal.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{TYPE_LABELS[goal.type]}</Badge>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(goal)}
                        title="Edit goal"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        onClick={() => handleDelete(goal)}
                        title="Delete goal"
                        className="hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="pt-1 text-lg">{goal.title}</CardTitle>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {goal.description && (
                      <p className="text-sm text-[#A0ADB8]">
                        {goal.description}
                      </p>
                    )}

                    {goal.dueDate && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#4A5568]">
                        <Calendar className="h-3.5 w-3.5" />
                        Target:{" "}
                        {format(
                          toZonedTime(new Date(goal.dueDate), timezone),
                          "MMM d, yyyy"
                        )}
                      </p>
                    )}

                    {/* Consistency Progress */}
                    <div className="space-y-1.5 rounded-lg border border-[#1E2630] bg-[#11151B] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#A0ADB8]">
                          {goal.habits.length > 0
                            ? "30-Day Habit Consistency"
                            : "No habits linked"}
                        </span>
                        <span className="font-semibold text-[#29D5F2]">
                          {goal.consistencyRate}%
                        </span>
                      </div>
                      <Progress value={goal.consistencyRate} className="h-2" />

                      {goal.habits.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1.5">
                          {goal.habits.map((h) => (
                            <span
                              key={h.id}
                              className="inline-flex items-center gap-1 rounded-md border border-[#1E2630] bg-[#151B23] px-2 py-1 text-xs text-[#E2E8F0]"
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: h.color ?? "#29D5F2" }}
                              />
                              {h.name}
                              <span className="inline-flex items-center text-[#37D99A]">
                                <Flame className="ml-0.5 h-3 w-3" />
                                {h.currentStreak}d
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick status buttons */}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {goal.status !== "COMPLETED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => handleStatusChange(goal, "COMPLETED")}
                      >
                        <CheckCircle2 className="h-4 w-4 text-[#37D99A]" />
                        Mark Completed
                      </Button>
                    )}
                    {goal.status !== "IN_PROGRESS" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => handleStatusChange(goal, "IN_PROGRESS")}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Reopen
                      </Button>
                    )}
                    {goal.status === "IN_PROGRESS" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => handleStatusChange(goal, "ABANDONED")}
                      >
                        Abandon
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGoal ? "Edit Goal" : "Create New Goal"}
            </DialogTitle>
            <DialogDescription>
              Connect habits to your goal to track execution automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Title</Label>
              <Input
                id="goal-title"
                placeholder="e.g., Build a consistent morning routine"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={goalType}
                  onValueChange={(v) => setGoalType(v as GoalType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WEEKLY">Weekly</SelectItem>
                    <SelectItem value="PERSONAL">Personal</SelectItem>
                    <SelectItem value="LONGTERM">Long-term</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="goal-due">Due Date (optional)</Label>
                <Input
                  id="goal-due"
                  type="date"
                  value={dueDateStr}
                  onChange={(e) => setDueDateStr(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-desc">Description (optional)</Label>
              <Textarea
                id="goal-desc"
                placeholder="What does success look like?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            {habits.length > 0 && (
              <div className="space-y-2">
                <Label>Linked Habits</Label>
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-[#1E2630] bg-[#11151B] p-3">
                  {habits.map((h) => (
                    <label
                      key={h.id}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-[#E2E8F0]"
                    >
                      <Checkbox
                        checked={linkedHabitIds.includes(h.id)}
                        onCheckedChange={() => toggleLinkedHabit(h.id)}
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: h.color ?? "#29D5F2" }}
                      />
                      <span className="truncate">{h.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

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
    </div>
  );
}
