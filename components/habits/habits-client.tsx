"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Target,
  Award,
  Loader2,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HabitCard } from "./habit-card";
import { HabitFormDialog } from "./habit-form-dialog";
import { isExactMilestone } from "@/lib/productivity/streaks";
import {
  getWeekDatesFromOffset,
  parseLocalDateStr,
} from "@/lib/productivity/dates";
import type { HabitDTO } from "@/types/productivity";

interface HabitsClientProps {
  initialHabits: HabitDTO[];
  todayStr: string;
}

export function HabitsClient({ initialHabits, todayStr }: HabitsClientProps) {
  const router = useRouter();
  const [habits, setHabits] = useState<HabitDTO[]>(initialHabits);
  const [filter, setFilter] = useState<"active" | "archived">("active");
  const [weekOffset, setWeekOffset] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HabitDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<{
    habitName: string;
    days: number;
  } | null>(null);

  const activeHabits = useMemo(
    () => habits.filter((h) => h.isActive),
    [habits]
  );
  const archivedHabits = useMemo(
    () => habits.filter((h) => !h.isActive),
    [habits]
  );

  const visibleHabits = filter === "active" ? activeHabits : archivedHabits;

  // Today's progress: active, unpaused, scheduled today only
  const scheduledTodayHabits = useMemo(
    () => activeHabits.filter((h) => !h.isPaused && h.isScheduledToday),
    [activeHabits]
  );
  const completedTodayCount = useMemo(
    () => scheduledTodayHabits.filter((h) => h.stats.completedToday).length,
    [scheduledTodayHabits]
  );
  const totalTodayCount = scheduledTodayHabits.length;
  const progressPct =
    totalTodayCount === 0
      ? 0
      : Math.round((completedTodayCount / totalTodayCount) * 100);

  const weekDates = useMemo(
    () => getWeekDatesFromOffset(todayStr, weekOffset),
    [todayStr, weekOffset]
  );

  const weekLabel = useMemo(() => {
    const start = parseLocalDateStr(weekDates[0]);
    const end = parseLocalDateStr(weekDates[6]);
    return `${format(start, "MMM d")} – ${format(end, "MMM d")}`;
  }, [weekDates]);

  async function refreshHabits(): Promise<HabitDTO[] | null> {
    const res = await fetch("/api/habits?includeInactive=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { habits: HabitDTO[] };
      setHabits(data.habits);
      router.refresh();
      return data.habits;
    }
    router.refresh();
    return null;
  }

  async function handleToggleToday(habit: HabitDTO) {
    if (habit.isPaused) return;
    setErrorMsg(null);
    setBusyId(habit.id);
    const nextDone = !habit.stats.completedToday;

    try {
      const res = await fetch(`/api/habits/${habit.id}/complete`, {
        method: nextDone ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: todayStr }),
      });

      if (!res.ok) throw new Error("Failed to toggle");
      const updatedList = await refreshHabits();
      if (nextDone && updatedList) {
        const updated = updatedList.find((h) => h.id === habit.id);
        if (updated && isExactMilestone(updated.stats.currentStreak)) {
          setMilestoneNotice({
            habitName: updated.name,
            days: updated.stats.currentStreak,
          });
        }
      }
    } catch {
      setErrorMsg("Failed to update habit completion. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePauseToggle(habit: HabitDTO) {
    setErrorMsg(null);
    setBusyId(habit.id);
    try {
      const res = await fetch(`/api/habits/${habit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPaused: !habit.isPaused }),
      });
      if (!res.ok) throw new Error("Failed to update pause state");
      await refreshHabits();
    } catch {
      setErrorMsg("Failed to update habit pause status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchiveToggle(habit: HabitDTO) {
    setErrorMsg(null);
    setBusyId(habit.id);
    try {
      const res = await fetch(`/api/habits/${habit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !habit.isActive }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      await refreshHabits();
    } catch {
      setErrorMsg("Failed to update habit status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/habits/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setDeleteTarget(null);
      await refreshHabits();
    } catch {
      setErrorMsg("Failed to delete habit.");
    } finally {
      setDeleting(false);
    }
  }

  function openCreateDialog() {
    setEditingHabit(null);
    setDialogOpen(true);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* 1. Page Heading & New Habit button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E2E8F0]">
            Habits
          </h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Build small habits. Stay consistent.
          </p>
        </div>

        <Button onClick={openCreateDialog} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          New Habit
        </Button>
      </div>

      {/* 2. Today's Progress */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#E2E8F0]">
                Today&apos;s Progress: {completedTodayCount}/{totalTodayCount}
              </p>
              <p className="mt-0.5 text-xs text-[#A0ADB8]">
                {totalTodayCount === 0
                  ? "No active habits scheduled for today."
                  : `${progressPct}% completed.`}
              </p>
            </div>
            <span className="rounded-full bg-[#29D5F2]/10 px-2.5 py-1 text-xs font-semibold text-[#29D5F2]">
              {progressPct}%
            </span>
          </div>
          <Progress value={progressPct} className="mt-3 h-2" />
        </CardContent>
      </Card>

      {/* Subtle Streak Milestone Banner */}
      {milestoneNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-3 text-sm text-[#E2E8F0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Award className="h-4 w-4 shrink-0 text-[#34D399]" />
            <p className="truncate">
              Milestone reached:{" "}
              <strong className="text-white">{milestoneNotice.days} consecutive days</strong>{" "}
              for {milestoneNotice.habitName}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMilestoneNotice(null)}
            aria-label="Dismiss milestone notification"
            className="rounded p-1 text-[#A0ADB8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* 3. Active / Archived Tabs & Subtle Week Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as "active" | "archived")}
        >
          <TabsList>
            <TabsTrigger value="active">
              Active ({activeHabits.length})
            </TabsTrigger>
            <TabsTrigger value="archived">
              Archived ({archivedHabits.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-1 rounded-lg border border-[#1E2630] bg-[#11151B] p-1">
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => prev - 1)}
            aria-label="Previous week"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#A0ADB8] transition-colors hover:bg-[#1E2630] hover:text-[#E2E8F0]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-2 text-xs font-medium text-[#E2E8F0]">
            {weekOffset === 0 ? `This week (${weekLabel})` : weekLabel}
          </span>
          <button
            type="button"
            disabled={weekOffset === 0}
            onClick={() => setWeekOffset((prev) => Math.min(0, prev + 1))}
            aria-label="Next week"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#A0ADB8] transition-colors hover:bg-[#1E2630] hover:text-[#E2E8F0] disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4. Habit Cards */}
      {visibleHabits.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Target className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              {filter === "active" ? "No active habits yet" : "No archived habits"}
            </p>
            <p className="mt-1 text-sm text-[#A0ADB8]">
              {filter === "active"
                ? "Create your first habit to start building consistency."
                : "Archived habits can be restored or removed here anytime."}
            </p>
            {filter === "active" && (
              <Button className="mt-4" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                Create Habit
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleHabits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              todayStr={todayStr}
              weekDates={weekDates}
              busy={busyId === habit.id}
              onToggleToday={handleToggleToday}
              onEdit={(target) => {
                setEditingHabit(target);
                setDialogOpen(true);
              }}
              onPauseToggle={handlePauseToggle}
              onArchiveToggle={handleArchiveToggle}
              onRequestDelete={(target) => setDeleteTarget(target)}
            />
          ))}
        </div>
      )}

      {/* 5. Create Habit Action */}
      {filter === "active" && visibleHabits.length > 0 && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Create Habit
          </Button>
        </div>
      )}

      {/* Create / Edit Modal */}
      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        habit={editingHabit}
        todayStr={todayStr}
        onSaved={() => {
          void refreshHabits();
        }}
      />

      {/* Delete Confirmation Modal */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Habit</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-[#E2E8F0]">
                {deleteTarget?.name}
              </strong>
              ? All check-ins and streak history for this habit will be
              permanently removed.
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
              Delete Habit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
