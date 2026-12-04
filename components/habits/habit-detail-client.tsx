"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowLeft,
  Check,
  Flame,
  Trophy,
  CalendarCheck,
  TrendingUp,
  Pencil,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { HabitFormDialog } from "./habit-form-dialog";
import {
  formatScheduleDays,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { HabitDetailDTO } from "@/types/productivity";

interface HabitDetailClientProps {
  initialHabit: HabitDetailDTO;
  todayStr: string;
  heatmapDays: string[];
}

export function HabitDetailClient({
  initialHabit,
  todayStr,
  heatmapDays,
}: HabitDetailClientProps) {
  const router = useRouter();
  const [habit, setHabit] = useState<HabitDetailDTO>(initialHabit);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [noteInput, setNoteInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const completionMap = new Map(habit.completions.map((c) => [c.date, c]));
  const color = habit.color ?? "#29D5F2";
  const selectedDone = completionMap.has(selectedDate);

  async function refreshDetail() {
    const res = await fetch(`/api/habits/${habit.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { habit: HabitDetailDTO };
      setHabit(data.habit);
    }
    router.refresh();
  }

  async function handleToggleDate(dateStr: string, note?: string) {
    setErrorMsg(null);
    setBusy(true);
    const isCurrentlyDone = completionMap.has(dateStr);

    try {
      const res = await fetch(`/api/habits/${habit.id}/complete`, {
        method: isCurrentlyDone ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isCurrentlyDone
            ? { date: dateStr }
            : { date: dateStr, note: note?.trim() || null }
        ),
      });

      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { habit: HabitDetailDTO };
      setHabit(data.habit);
      if (!isCurrentlyDone) setNoteInput("");
      router.refresh();
    } catch {
      setErrorMsg("Could not update completion. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/habits"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0ADB8] hover:text-[#29D5F2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Habits
          </Link>
          <div className="flex items-center gap-2.5 pt-1">
            <span
              className="h-3.5 w-3.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            <h1 className="text-2xl font-bold text-[#E2E8F0]">{habit.name}</h1>
            <Badge variant="outline">
              {formatScheduleDays(habit.scheduleDays)}
            </Badge>
            {!habit.isActive && <Badge variant="secondary">Archived</Badge>}
          </div>
          {habit.description && (
            <p className="text-sm text-[#A0ADB8]">{habit.description}</p>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" />
            Edit Habit
          </Button>
          <Button
            size="sm"
            disabled={busy}
            variant={habit.stats.completedToday ? "secondary" : "default"}
            onClick={() => handleToggleDate(todayStr)}
          >
            <Check className="h-4 w-4" />
            {habit.stats.completedToday ? "Completed Today" : "Complete Today"}
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Current Streak
            </CardTitle>
            <Flame className="h-4 w-4 text-[#37D99A]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {habit.stats.currentStreak}d
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Longest Streak
            </CardTitle>
            <Trophy className="h-4 w-4 text-[#F5A623]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {habit.stats.longestStreak}d
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              30-Day Consistency
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {habit.stats.completionRate30d}%
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-[#A0ADB8]">
              Total Check-ins
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-[#9370FF]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#E2E8F0]">
              {habit.stats.totalCompletions}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 90-Day Activity Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">90-Day Activity Heatmap</CardTitle>
          <p className="text-xs text-[#4A5568]">
            Select any day below to log or uncheck a completion.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-15 sm:grid-cols-18 md:grid-cols-30 gap-1.5">
            {heatmapDays.map((dayStr) => {
              const done = completionMap.has(dayStr);
              const scheduled = isHabitScheduledOnDateStr(
                habit.scheduleDays,
                dayStr
              );
              const isSelected = selectedDate === dayStr;

              return (
                <button
                  key={dayStr}
                  type="button"
                  onClick={() => setSelectedDate(dayStr)}
                  title={`${dayStr} — ${done ? "Completed" : scheduled ? "Scheduled" : "Rest day"}`}
                  className={cn(
                    "aspect-square rounded-sm border transition-all",
                    done
                      ? "border-transparent"
                      : scheduled
                        ? "border-[#1E2630] bg-[#11151B]"
                        : "border-transparent bg-[#11151B]/50 opacity-50",
                    isSelected && "ring-2 ring-white ring-offset-1 ring-offset-[#151B23]"
                  )}
                  style={done ? { backgroundColor: color } : undefined}
                />
              );
            })}
          </div>

          {/* Selected Date Action Bar */}
          <div className="flex flex-col gap-3 rounded-lg border border-[#1E2630] bg-[#11151B] p-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#E2E8F0]">
                {format(parseLocalDateStr(selectedDate), "EEEE, MMM d, yyyy")}
              </p>
              <p className="text-xs text-[#4A5568]">
                {selectedDone
                  ? `Completed${completionMap.get(selectedDate)?.note ? ` — "${completionMap.get(selectedDate)?.note}"` : ""}`
                  : "Not completed on this day"}
              </p>
            </div>

            {!selectedDone && (
              <Input
                placeholder="Optional note..."
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="sm:max-w-xs"
              />
            )}

            <Button
              size="sm"
              disabled={busy}
              variant={selectedDone ? "outline" : "default"}
              onClick={() => handleToggleDate(selectedDate, noteInput)}
            >
              {selectedDone ? "Undo Completion" : "Mark Completed"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Linked Goals & Recent Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Linked Goals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {habit.linkedGoals.length === 0 ? (
              <p className="text-sm text-[#4A5568]">
                This habit isn&apos;t linked to any goals yet. Link it from the{" "}
                <Link href="/goals" className="text-[#29D5F2] hover:underline">
                  Goals page
                </Link>
                .
              </p>
            ) : (
              habit.linkedGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E2630] bg-[#11151B] p-3"
                >
                  <span className="text-sm font-medium text-[#E2E8F0]">
                    {goal.title}
                  </span>
                  <Badge variant="outline">{goal.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Check-ins</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-72 overflow-y-auto">
            {habit.completions.length === 0 ? (
              <p className="text-sm text-[#4A5568]">No completions logged yet.</p>
            ) : (
              habit.completions.slice(0, 15).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-lg border border-[#1E2630] bg-[#11151B] px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#E2E8F0]">
                      {format(parseLocalDateStr(entry.date), "EEE, MMM d, yyyy")}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-[#A0ADB8]">{entry.note}</p>
                    )}
                  </div>
                  <Badge variant="success">Done</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <HabitFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        habit={habit}
        onSaved={refreshDetail}
      />
    </div>
  );
}
