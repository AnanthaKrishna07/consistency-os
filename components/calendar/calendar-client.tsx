"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addMonths, format, startOfMonth, subMonths } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  BookOpen,
  CalendarDays,
  Trophy,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { MonthlyCalendarData } from "@/lib/productivity/calendar";

interface CalendarClientProps {
  initialCalendar: MonthlyCalendarData;
  todayStr: string;
}

const WEEKDAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarClient({
  initialCalendar,
  todayStr,
}: CalendarClientProps) {
  const router = useRouter();
  const [calendar, setCalendar] = useState<MonthlyCalendarData>(initialCalendar);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [yearNum, monthNum] = calendar.month.split("-").map(Number);
  const monthDate = startOfMonth(new Date(yearNum, monthNum - 1, 1));
  const leadingBlankCount = monthDate.getDay();
  const sortedDates = Object.keys(calendar.days).sort();
  const selectedDay = calendar.days[selectedDate] ?? null;

  async function loadMonth(targetMonth: string, focusDate?: string) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/calendar?month=${targetMonth}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { calendar: MonthlyCalendarData };
      setCalendar(data.calendar);
      if (focusDate && data.calendar.days[focusDate]) {
        setSelectedDate(focusDate);
      } else {
        const firstKey = Object.keys(data.calendar.days).sort()[0];
        if (firstKey) setSelectedDate(firstKey);
      }
    } catch {
      setErrorMsg("Failed to load calendar month.");
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleDayHabit(habitId: string, currentlyDone: boolean) {
    setBusyKey(`habit:${habitId}`);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/habits/${habitId}/complete`, {
        method: currentlyDone ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate }),
      });
      if (!res.ok) throw new Error("Failed");
      await loadMonth(calendar.month, selectedDate);
      router.refresh();
    } catch {
      setErrorMsg("Could not update habit completion.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleSchedule(itemId: string, currentlyDone: boolean) {
    setBusyKey(`sched:${itemId}`);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/schedule/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !currentlyDone }),
      });
      if (!res.ok) throw new Error("Failed");
      await loadMonth(calendar.month, selectedDate);
      router.refresh();
    } catch {
      setErrorMsg("Could not update schedule item.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Calendar</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Unified view of habits, schedule blocks, goal deadlines, and journal entries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            disabled={loading}
            onClick={() =>
              loadMonth(format(subMonths(monthDate, 1), "yyyy-MM"))
            }
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-[#E2E8F0]">
            {format(monthDate, "MMMM yyyy")}
          </span>
          <Button
            variant="outline"
            size="icon"
            disabled={loading}
            onClick={() =>
              loadMonth(format(addMonths(monthDate, 1), "yyyy-MM"))
            }
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={() => loadMonth(todayStr.slice(0, 7), todayStr)}
          >
            Today
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <Card className="lg:col-span-7 xl:col-span-8">
          <CardContent className="p-3 sm:p-5">
            <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
              {WEEKDAY_HEADERS.map((d) => (
                <div
                  key={d}
                  className="py-1 text-xs font-semibold uppercase tracking-wider text-[#4A5568]"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingBlankCount }).map((_, idx) => (
                <div key={`blank-${idx}`} className="aspect-square" />
              ))}

              {sortedDates.map((dateStr) => {
                const day = calendar.days[dateStr];
                const dayNum = Number(dateStr.split("-")[2]);
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                const allHabitsDone =
                  day.habitsScheduled > 0 &&
                  day.habitsCompleted >= day.habitsScheduled;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    className={cn(
                      "flex flex-col justify-between rounded-lg border p-1.5 sm:p-2 text-left transition-all min-h-[58px] sm:min-h-[76px]",
                      isSelected
                        ? "border-[#29D5F2] bg-[#29D5F2]/10"
                        : "border-[#1E2630] bg-[#11151B] hover:border-[#4A5568]",
                      isToday && !isSelected && "border-[#367CF7]/60"
                    )}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={cn(
                          "text-xs font-semibold",
                          isToday
                            ? "text-[#29D5F2]"
                            : isSelected
                              ? "text-[#E2E8F0]"
                              : "text-[#A0ADB8]"
                        )}
                      >
                        {dayNum}
                      </span>
                      {allHabitsDone && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#37D99A]" />
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1 mt-1">
                      {day.habitsScheduled > 0 && (
                        <span className="rounded bg-[#151B23] px-1 py-0.5 text-[10px] text-[#37D99A]">
                          {day.habitsCompleted}/{day.habitsScheduled}
                        </span>
                      )}
                      {day.scheduleItems.length > 0 && (
                        <span className="h-2 w-2 rounded-full bg-[#367CF7]" title="Schedule items" />
                      )}
                      {day.journal && (
                        <span className="h-2 w-2 rounded-full bg-[#9370FF]" title="Journal entry" />
                      )}
                      {day.goalsDue.length > 0 && (
                        <span className="h-2 w-2 rounded-full bg-[#F5A623]" title="Goal due" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#4A5568]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#37D99A]" /> Habits complete
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#367CF7]" /> Schedule
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#9370FF]" /> Journal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F5A623]" /> Goal due
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Day Inspector Panel */}
        <Card className="lg:col-span-5 xl:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {selectedDay
                ? format(parseLocalDateStr(selectedDay.date), "EEEE, MMM d, yyyy")
                : "Select a day"}
            </CardTitle>
            {selectedDay && (
              <p className="text-xs text-[#4A5568]">
                {selectedDay.habitsCompleted} of {selectedDay.habitsScheduled} scheduled habits done
              </p>
            )}
          </CardHeader>

          <CardContent className="space-y-5">
            {selectedDay && (
              <>
                {/* Habits for selected day */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5568]">
                    Habits
                  </p>
                  {selectedDay.habits.length === 0 ? (
                    <p className="text-xs text-[#4A5568]">
                      No habits scheduled for this day.
                    </p>
                  ) : (
                    selectedDay.habits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        disabled={busyKey === `habit:${h.id}`}
                        onClick={() => handleToggleDayHabit(h.id, h.completed)}
                        className="flex w-full items-center gap-2.5 rounded-lg border border-[#1E2630] bg-[#11151B] p-2.5 text-left hover:border-[#4A5568] transition-colors"
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                            h.completed
                              ? "border-[#37D99A] bg-[#37D99A] text-[#080A0D]"
                              : "border-[#4A5568]"
                          )}
                        >
                          {h.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: h.color }}
                        />
                        <span
                          className={cn(
                            "text-sm truncate flex-1",
                            h.completed
                              ? "text-[#A0ADB8] line-through"
                              : "text-[#E2E8F0]"
                          )}
                        >
                          {h.name}
                        </span>
                      </button>
                    ))
                  )}
                </div>

                {/* Schedule items */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5568]">
                      Schedule
                    </p>
                    <Link
                      href="/schedule"
                      className="text-xs text-[#29D5F2] hover:underline"
                    >
                      Open Schedule
                    </Link>
                  </div>
                  {selectedDay.scheduleItems.length === 0 ? (
                    <p className="text-xs text-[#4A5568] flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" /> No schedule blocks
                    </p>
                  ) : (
                    selectedDay.scheduleItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busyKey === `sched:${item.id}`}
                        onClick={() =>
                          handleToggleSchedule(item.id, item.isCompleted)
                        }
                        className="flex w-full items-start gap-2.5 rounded-lg border border-[#1E2630] bg-[#11151B] p-2.5 text-left"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                            item.isCompleted
                              ? "border-[#29D5F2] bg-[#29D5F2] text-[#080A0D]"
                              : "border-[#4A5568]"
                          )}
                        >
                          {item.isCompleted && (
                            <Check className="h-3 w-3 stroke-[3]" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-sm truncate",
                              item.isCompleted
                                ? "text-[#4A5568] line-through"
                                : "text-[#E2E8F0]"
                            )}
                          >
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#4A5568] flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {format(
                              toZonedTime(
                                new Date(item.startTime),
                                calendar.timezone
                              ),
                              "h:mm a"
                            )}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {/* Goals due */}
                {selectedDay.goalsDue.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5568]">
                      Goals Due
                    </p>
                    {selectedDay.goalsDue.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between rounded-lg border border-[#F5A623]/30 bg-[#F5A623]/5 p-2.5"
                      >
                        <span className="flex items-center gap-2 text-sm text-[#E2E8F0] truncate">
                          <Trophy className="h-4 w-4 text-[#F5A623] shrink-0" />
                          {g.title}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {g.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}

                {/* Journal */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5568]">
                    Journal
                  </p>
                  {selectedDay.journal ? (
                    <Link
                      href={`/journal/${selectedDay.journal.id}`}
                      className="block rounded-lg border border-[#1E2630] bg-[#11151B] p-3 hover:border-[#9370FF]/60 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9370FF]">
                          <BookOpen className="h-3.5 w-3.5" />
                          Entry Logged
                        </span>
                        {selectedDay.journal.mood && (
                          <Badge variant="secondary" className="text-[10px]">
                            {selectedDay.journal.mood}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-[#A0ADB8] line-clamp-3">
                        {selectedDay.journal.excerpt}
                      </p>
                    </Link>
                  ) : (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <Link href={`/journal?compose=${selectedDay.date}`}>
                        <BookOpen className="h-4 w-4" />
                        Write Entry for {selectedDay.date}
                      </Link>
                    </Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
