"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowLeft,
  Award,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Pause,
  Pencil,
  Play,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HabitFormDialog } from "./habit-form-dialog";
import { getHabitCardTheme } from "@/lib/productivity/habit-colors";
import {
  formatScheduleDays,
  getHabitMilestone,
  isExactMilestone,
  isHabitPausedOnDateStr,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import {
  getWeekDatesFromOffset,
  parseLocalDateStr,
} from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { HabitDetailDTO } from "@/types/productivity";

const MONDAY_WEEK_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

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
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [noteInput, setNoteInput] = useState("");
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [show90DayOverview, setShow90DayOverview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [milestoneBanner, setMilestoneBanner] = useState<number | null>(null);

  const theme = getHabitCardTheme(habit.color);
  const completionMap = useMemo(
    () => new Map(habit.completions.map((c) => [c.date, c])),
    [habit.completions]
  );
  const selectedDone = completionMap.has(selectedDate);
  const milestone = getHabitMilestone(habit.stats.currentStreak);

  const weekDates = useMemo(
    () => getWeekDatesFromOffset(todayStr, weekOffset),
    [todayStr, weekOffset]
  );

  const weekLabel = useMemo(() => {
    const start = parseLocalDateStr(weekDates[0]);
    const end = parseLocalDateStr(weekDates[6]);
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }, [weekDates]);

  const recentCompletions = showFullHistory
    ? habit.completions
    : habit.completions.slice(0, 7);

  async function refreshDetail() {
    const res = await fetch(`/api/habits/${habit.id}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { habit: HabitDetailDTO };
      setHabit(data.habit);
    }
    router.refresh();
  }

  async function handleToggleDate(dateStr: string, note?: string) {
    if (dateStr > todayStr) return;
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
      if (!isCurrentlyDone) {
        setNoteInput("");
        if (
          dateStr === todayStr &&
          isExactMilestone(data.habit.stats.currentStreak)
        ) {
          setMilestoneBanner(data.habit.stats.currentStreak);
        }
      } else {
        setMilestoneBanner(null);
      }
      router.refresh();
    } catch {
      setErrorMsg("Could not update completion. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePauseToggle() {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/habits/${habit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPaused: !habit.isPaused }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { habit: HabitDetailDTO };
      setHabit(data.habit);
      router.refresh();
    } catch {
      setErrorMsg("Failed to update pause state.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <Link
          href="/habits"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0ADB8] transition-colors hover:text-[#29D5F2]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Habits
        </Link>
      </div>

      {/* 1. Full-Color Habit Header & Completion Action */}
      <section
        className="rounded-2xl border p-5 sm:p-6 transition-colors"
        style={{
          backgroundColor: theme.background,
          borderColor: theme.border,
          color: theme.textPrimary,
        }}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                }}
              >
                {formatScheduleDays(habit.scheduleDays)}
              </span>

              {habit.isPaused && habit.isActive && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  <Pause className="h-3 w-3" />
                  Paused
                </span>
              )}

              {!habit.isActive && (
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  Archived
                </span>
              )}

              {habit.reminderEnabled && habit.reminderTime && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.textSecondary,
                  }}
                >
                  <Bell className="h-3 w-3" />
                  {habit.reminderTime}
                </span>
              )}
            </div>

            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: theme.textPrimary }}
            >
              {habit.name}
            </h1>

            {habit.description && (
              <p
                className="max-w-2xl text-sm leading-relaxed"
                style={{ color: theme.textSecondary }}
              >
                {habit.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {habit.isActive && !habit.isPaused && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleDate(todayStr)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60"
                style={
                  habit.stats.completedToday
                    ? {
                        backgroundColor: theme.badgeBg,
                        color: theme.textPrimary,
                        border: `1px solid ${theme.border}`,
                      }
                    : {
                        backgroundColor: theme.checkboxDoneBg,
                        color: theme.checkboxDoneIcon,
                      }
                }
              >
                <Check className="h-4 w-4 stroke-[3]" />
                {habit.stats.completedToday
                  ? "Completed Today (Undo)"
                  : "Mark as Completed"}
              </button>
            )}

            {habit.isActive && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePauseToggle()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
                style={{
                  backgroundColor: theme.badgeBg,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                }}
              >
                {habit.isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors"
              style={{
                backgroundColor: theme.badgeBg,
                borderColor: theme.border,
                color: theme.textPrimary,
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Habit
            </button>
          </div>
        </div>
      </section>

      {milestoneBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-3 text-sm text-[#E2E8F0]">
          <Award className="h-4 w-4 shrink-0 text-[#34D399]" />
          <span>
            Milestone reached:{" "}
            <strong className="text-white">{milestoneBanner} consecutive days</strong>{" "}
            on {habit.name}.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* 2. Important Statistics — Strictly 2 Prominent Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              Current Streak
            </CardTitle>
            <Flame className="h-4 w-4 text-[#34D399]" />
          </CardHeader>
          <CardContent className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold text-[#E2E8F0]">
              {habit.stats.currentStreak}{" "}
              <span className="text-base font-medium text-[#A0ADB8]">
                {habit.stats.currentStreak === 1 ? "day" : "days"}
              </span>
            </div>
            {milestone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#34D399]/15 px-2.5 py-0.5 text-xs font-semibold text-[#34D399]">
                <Award className="h-3.5 w-3.5" />
                {milestone}-day milestone
              </span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-[#A0ADB8]">
              30-Day Completion
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#29D5F2]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E2E8F0]">
              {habit.stats.completionRate30d}%
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Based on scheduled active days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. Weekly Calendar (Primary Tracking Interface) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Weekly Calendar</CardTitle>
            <p className="mt-0.5 text-xs text-[#64748B]">{weekLabel}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWeekOffset((prev) => prev - 1)}
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            {weekOffset !== 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWeekOffset(0);
                  setSelectedDate(todayStr);
                }}
              >
                Today
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={weekOffset >= 0}
              onClick={() => setWeekOffset((prev) => Math.min(0, prev + 1))}
              aria-label="Next week"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-7 gap-2">
            {weekDates.map((dayStr, idx) => {
              const isFuture = dayStr > todayStr;
              const isToday = dayStr === todayStr;
              const done = completionMap.has(dayStr);
              const scheduled = isHabitScheduledOnDateStr(
                habit.scheduleDays,
                dayStr
              );
              const pausedDay = isHabitPausedOnDateStr(
                dayStr,
                habit.pausedRanges,
                habit.isPaused,
                todayStr
              );
              const missed =
                !isFuture && !isToday && scheduled && !pausedDay && !done;
              const isSelected = selectedDate === dayStr;
              const dayNumber = format(parseLocalDateStr(dayStr), "d");

              return (
                <button
                  key={dayStr}
                  type="button"
                  disabled={isFuture}
                  onClick={() => setSelectedDate(dayStr)}
                  aria-label={`${dayStr}: ${
                    done
                      ? "Completed"
                      : isFuture
                        ? "Future day"
                        : pausedDay
                          ? "Paused"
                          : missed
                            ? "Missed"
                            : scheduled
                              ? "Due today"
                              : "Rest day"
                  }`}
                  className={cn(
                    "flex flex-col items-center justify-between gap-2 rounded-xl border p-2 sm:p-3 transition-all",
                    isFuture && "cursor-not-allowed opacity-45 border-dashed border-[#1E2630]",
                    !isFuture && !done && "bg-[#11151B] hover:border-[#29D5F2]/50",
                    pausedDay && !done && "opacity-60",
                    isToday && "ring-2 ring-[#29D5F2]",
                    isSelected &&
                      !isFuture &&
                      "ring-2 ring-white ring-offset-2 ring-offset-[#151B23]"
                  )}
                  style={
                    done
                      ? {
                          backgroundColor: theme.background,
                          borderColor: theme.border,
                          color: theme.textPrimary,
                        }
                      : undefined
                  }
                >
                  <span
                    className="text-[11px] font-medium"
                    style={
                      done
                        ? { color: theme.textSecondary }
                        : { color: "#A0ADB8" }
                    }
                  >
                    {MONDAY_WEEK_SHORT[idx]}
                  </span>

                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold",
                      !done && missed && "bg-[#1E2630] text-[#94A3B8]",
                      !done && (!scheduled || pausedDay) && "bg-[#0D1117] text-[#4A5568]",
                      !done && isToday && !pausedDay && "bg-[#29D5F2]/15 text-[#29D5F2]",
                      !done && isFuture && "text-[#4A5568]"
                    )}
                    style={
                      done
                        ? {
                            backgroundColor: theme.checkboxDoneBg,
                            color: theme.checkboxDoneIcon,
                          }
                        : undefined
                    }
                  >
                    {done ? <Check className="h-4 w-4 stroke-[3]" /> : dayNumber}
                  </span>

                  <span
                    className="text-[10px] font-medium"
                    style={
                      done
                        ? { color: theme.textSecondary }
                        : { color: "#64748B" }
                    }
                  >
                    {done
                      ? "Done"
                      : isFuture
                        ? "Future"
                        : pausedDay
                          ? "Paused"
                          : !scheduled
                            ? "Rest"
                            : isToday
                              ? "Today"
                              : "Missed"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Day Inline Check-in / Undo Bar */}
          {selectedDate <= todayStr && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#1E2630] bg-[#11151B] p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#E2E8F0]">
                  {format(parseLocalDateStr(selectedDate), "EEEE, MMM d, yyyy")}
                </p>
                <p className="mt-0.5 text-xs text-[#A0ADB8]">
                  {selectedDone
                    ? `Completed${
                        completionMap.get(selectedDate)?.note
                          ? ` — "${completionMap.get(selectedDate)?.note}"`
                          : ""
                      }`
                    : isHabitPausedOnDateStr(
                          selectedDate,
                          habit.pausedRanges,
                          habit.isPaused,
                          todayStr
                        )
                      ? "Paused on this day"
                      : isHabitScheduledOnDateStr(
                            habit.scheduleDays,
                            selectedDate
                          )
                        ? "Scheduled day — ready to log"
                        : "Unscheduled rest day"}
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
                type="button"
                size="sm"
                disabled={busy}
                variant={selectedDone ? "outline" : "default"}
                onClick={() => void handleToggleDate(selectedDate, noteInput)}
              >
                {selectedDone ? "Undo Completion" : "Mark Completed"}
              </Button>
            </div>
          )}

          {/* Optional Compact 90-Day Secondary History Toggle */}
          <div className="border-t border-[#1E2630] pt-3">
            <button
              type="button"
              onClick={() => setShow90DayOverview((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0ADB8] transition-colors hover:text-[#29D5F2]"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {show90DayOverview
                ? "Hide 90-day overview"
                : "View compact 90-day overview"}
              {show90DayOverview ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {show90DayOverview && (
              <div className="mt-3 grid grid-cols-15 sm:grid-cols-18 md:grid-cols-30 gap-1">
                {heatmapDays.map((dayStr) => {
                  const done = completionMap.has(dayStr);
                  const scheduled = isHabitScheduledOnDateStr(
                    habit.scheduleDays,
                    dayStr
                  );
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
                            : "border-transparent bg-[#11151B]/50 opacity-50"
                      )}
                      style={done ? { backgroundColor: theme.background } : undefined}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 4. Recent Activity (Latest 5–7 with View Full History) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base">Recent Activity</CardTitle>
          {habit.completions.length > 7 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowFullHistory((prev) => !prev)}
              className="text-xs text-[#29D5F2]"
            >
              {showFullHistory
                ? "Show Latest 7"
                : `View Full History (${habit.completions.length})`}
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-2">
          {habit.completions.length === 0 ? (
            <p className="text-sm text-[#64748B]">
              No activity recorded yet. Mark a day complete above to begin your
              streak.
            </p>
          ) : (
            recentCompletions.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#1E2630] bg-[#11151B] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#E2E8F0]">
                    {format(parseLocalDateStr(entry.date), "EEE, MMM d, yyyy")}
                  </p>
                  {entry.note && (
                    <p className="mt-0.5 truncate text-xs text-[#A0ADB8]">
                      {entry.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-medium text-[#34D399]">
                    Completed
                  </span>
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: theme.background,
                      color: theme.textPrimary,
                    }}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <HabitFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        habit={habit}
        todayStr={todayStr}
        onSaved={() => {
          void refreshDetail();
        }}
      />
    </div>
  );
}
