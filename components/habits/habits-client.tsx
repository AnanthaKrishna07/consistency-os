"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus,
  Check,
  Flame,
  Archive,
  ArchiveRestore,
  Pencil,
  Trash2,
  ChevronRight,
  Target,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HabitFormDialog } from "./habit-form-dialog";
import { formatScheduleDays } from "@/lib/productivity/streaks";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { HabitDTO } from "@/types/productivity";

interface HabitsClientProps {
  initialHabits: HabitDTO[];
  todayStr: string;
  last7Days: string[];
}

export function HabitsClient({
  initialHabits,
  todayStr,
  last7Days,
}: HabitsClientProps) {
  const router = useRouter();
  const [habits, setHabits] = useState<HabitDTO[]>(initialHabits);
  const [filter, setFilter] = useState<"active" | "archived">("active");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleHabits = habits.filter((h) =>
    filter === "active" ? h.isActive : !h.isActive
  );

  async function refreshHabits() {
    const res = await fetch("/api/habits?includeInactive=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { habits: HabitDTO[] };
      setHabits(data.habits);
    }
    router.refresh();
  }

  async function handleToggleToday(habit: HabitDTO) {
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
      await refreshHabits();
    } catch {
      setErrorMsg("Failed to update habit completion.");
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

  async function handleDelete(habit: HabitDTO) {
    if (
      !window.confirm(
        `Delete "${habit.name}" and all its completion history? This cannot be undone.`
      )
    ) {
      return;
    }

    setErrorMsg(null);
    setBusyId(habit.id);
    try {
      const res = await fetch(`/api/habits/${habit.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      await refreshHabits();
    } catch {
      setErrorMsg("Failed to delete habit.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Habits</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Build daily routines, monitor streaks, and track consistency.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingHabit(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Habit
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Filter tabs */}
      <Tabs
        value={filter}
        onValueChange={(v) => setFilter(v as "active" | "archived")}
      >
        <TabsList>
          <TabsTrigger value="active">
            Active ({habits.filter((h) => h.isActive).length})
          </TabsTrigger>
          <TabsTrigger value="archived">
            Archived ({habits.filter((h) => !h.isActive).length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Habits list */}
      {visibleHabits.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Target className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              {filter === "active"
                ? "No active habits yet"
                : "No archived habits"}
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              {filter === "active"
                ? "Create your first habit to start tracking streaks."
                : "Archived habits you pause will appear here."}
            </p>
            {filter === "active" && (
              <Button
                className="mt-4"
                onClick={() => {
                  setEditingHabit(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Habit
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleHabits.map((habit) => {
            const done = habit.stats.completedToday;
            const color = habit.color ?? "#29D5F2";
            const busy = busyId === habit.id;

            return (
              <Card
                key={habit.id}
                className={cn(
                  "transition-colors",
                  done && habit.isActive && "border-[#37D99A]/30"
                )}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Toggle + Info */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {habit.isActive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleToday(habit)}
                          aria-label={`Mark ${habit.name} as ${done ? "incomplete" : "complete"} today`}
                          className={cn(
                            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all",
                            done
                              ? "border-[#37D99A] bg-[#37D99A] text-[#080A0D]"
                              : "border-[#4A5568] hover:border-[#29D5F2]"
                          )}
                        >
                          {done && <Check className="h-4 w-4 stroke-[3]" />}
                        </button>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <Link
                            href={`/habits/${habit.id}`}
                            className="text-base font-semibold text-[#E2E8F0] hover:text-[#29D5F2] transition-colors truncate"
                          >
                            {habit.name}
                          </Link>
                          <Badge variant="outline" className="text-[11px]">
                            {formatScheduleDays(habit.scheduleDays)}
                          </Badge>
                        </div>

                        {habit.description && (
                          <p className="mt-1 text-sm text-[#A0ADB8] line-clamp-2">
                            {habit.description}
                          </p>
                        )}

                        {/* Stats row */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[#A0ADB8]">
                          <span className="inline-flex items-center gap-1 font-medium text-[#37D99A]">
                            <Flame className="h-3.5 w-3.5" />
                            {habit.stats.currentStreak}d current
                          </span>
                          <span>Best: {habit.stats.longestStreak}d</span>
                          <span>30d rate: {habit.stats.completionRate30d}%</span>
                          <span>{habit.stats.totalCompletions} total</span>
                        </div>
                      </div>
                    </div>

                    {/* Right: 7-day strip + actions */}
                    <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                      <div className="flex items-center gap-1.5">
                        {last7Days.map((dayStr) => {
                          const dayDone = habit.recentCompletions[dayStr];
                          const shortDay = format(
                            parseLocalDateStr(dayStr),
                            "EEEEE"
                          );
                          return (
                            <div
                              key={dayStr}
                              title={`${dayStr}: ${dayDone ? "Completed" : "Not completed"}`}
                              className="flex flex-col items-center gap-1"
                            >
                              <span className="text-[10px] text-[#4A5568]">
                                {shortDay}
                              </span>
                              <span
                                className={cn(
                                  "h-6 w-6 rounded-md border flex items-center justify-center text-[10px]",
                                  dayDone
                                    ? "border-transparent text-[#080A0D]"
                                    : "border-[#1E2630] bg-[#11151B]"
                                )}
                                style={
                                  dayDone ? { backgroundColor: color } : undefined
                                }
                              >
                                {dayDone && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => {
                            setEditingHabit(habit);
                            setDialogOpen(true);
                          }}
                          title="Edit habit"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => handleArchiveToggle(habit)}
                          title={habit.isActive ? "Archive habit" : "Restore habit"}
                        >
                          {habit.isActive ? (
                            <Archive className="h-4 w-4" />
                          ) : (
                            <ArchiveRestore className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          onClick={() => handleDelete(habit)}
                          title="Delete habit"
                          className="hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button asChild variant="ghost" size="icon" title="Details">
                          <Link href={`/habits/${habit.id}`}>
                            <ChevronRight className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <HabitFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        habit={editingHabit}
        onSaved={refreshHabits}
      />
    </div>
  );
}
