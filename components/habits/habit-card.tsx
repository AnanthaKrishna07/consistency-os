"use client";

import { useRouter } from "next/navigation";
import {
  Check,
  Flame,
  MoreVertical,
  Pause,
  Play,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  Bell,
  Award,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getHabitCardTheme } from "@/lib/productivity/habit-colors";
import {
  formatScheduleDays,
  getHabitMilestone,
  isHabitPausedOnDateStr,
  isHabitScheduledOnDateStr,
} from "@/lib/productivity/streaks";
import { cn } from "@/lib/utils";
import type { HabitDTO } from "@/types/productivity";

const MONDAY_WEEK_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

interface HabitCardProps {
  habit: HabitDTO;
  todayStr: string;
  weekDates: string[];
  busy?: boolean;
  preview?: boolean;
  onToggleToday?: (habit: HabitDTO) => void;
  onEdit?: (habit: HabitDTO) => void;
  onPauseToggle?: (habit: HabitDTO) => void;
  onArchiveToggle?: (habit: HabitDTO) => void;
  onRequestDelete?: (habit: HabitDTO) => void;
}

export function HabitCard({
  habit,
  todayStr,
  weekDates,
  busy = false,
  preview = false,
  onToggleToday,
  onEdit,
  onPauseToggle,
  onArchiveToggle,
  onRequestDelete,
}: HabitCardProps) {
  const router = useRouter();
  const theme = getHabitCardTheme(habit.color);
  const completedSet = new Set(habit.completedDates);
  const doneToday = habit.stats.completedToday;
  const milestone = getHabitMilestone(habit.stats.currentStreak);

  const statusLabel = !habit.isActive
    ? "Archived"
    : habit.isPaused
      ? "Paused"
      : doneToday
        ? "Completed today"
        : habit.isScheduledToday
          ? "Due today"
          : "Rest day";

  function handleOpenDetail() {
    if (preview) return;
    router.push(`/habits/${habit.id}`);
  }

  return (
    <article
      role={preview ? undefined : "link"}
      tabIndex={preview ? undefined : 0}
      aria-label={preview ? undefined : `Open ${habit.name} details`}
      onClick={handleOpenDetail}
      onKeyDown={(e) => {
        if (!preview && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          handleOpenDetail();
        }
      }}
      className={cn(
        "group relative flex flex-col justify-between rounded-2xl border p-4 sm:p-5 transition-all duration-150",
        !preview &&
          "cursor-pointer hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
        (!habit.isActive || habit.isPaused) && "opacity-90"
      )}
      style={{
        backgroundColor: theme.background,
        borderColor: theme.border,
        color: theme.textPrimary,
      }}
    >
      {/* Top Row: Completion Toggle + Title/Frequency + Three-Dot Menu */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {habit.isActive && (
            <button
              type="button"
              disabled={busy || preview || habit.isPaused}
              onClick={(e) => {
                e.stopPropagation();
                onToggleToday?.(habit);
              }}
              aria-label={
                habit.isPaused
                  ? `${habit.name} is paused`
                  : doneToday
                    ? `Undo ${habit.name} completion for today`
                    : `Mark ${habit.name} as complete today`
              }
              title={
                habit.isPaused
                  ? "Paused — resume to log"
                  : doneToday
                    ? "Undo today's completion"
                    : "Mark complete today"
              }
              className={cn(
                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 transition-all",
                !preview && !habit.isPaused && "hover:scale-105 active:scale-95",
                habit.isPaused && "cursor-not-allowed opacity-70"
              )}
              style={
                doneToday
                  ? {
                      backgroundColor: theme.checkboxDoneBg,
                      borderColor: theme.checkboxDoneBg,
                      color: theme.checkboxDoneIcon,
                    }
                  : {
                      backgroundColor: theme.checkboxIdleBg,
                      borderColor: theme.checkboxIdleBorder,
                      color: theme.textPrimary,
                    }
              }
            >
              {habit.isPaused ? (
                <Pause className="h-3.5 w-3.5" />
              ) : doneToday ? (
                <Check className="h-4 w-4 stroke-[3]" />
              ) : null}
            </button>
          )}

          <div className="min-w-0 flex-1">
            <h3
              className="truncate text-base sm:text-lg font-bold leading-snug tracking-tight"
              style={{ color: theme.textPrimary }}
            >
              {habit.name || "Untitled habit"}
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                }}
              >
                {formatScheduleDays(habit.scheduleDays)}
              </span>

              {habit.isPaused && habit.isActive && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  <Pause className="h-3 w-3" />
                  Paused
                </span>
              )}

              {habit.reminderEnabled && habit.reminderTime && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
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
          </div>
        </div>

        {/* Three-dot Menu (Edit, Pause/Resume, Archive/Restore, Delete) */}
        {!preview && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={busy}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Options for ${habit.name}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                style={{ color: theme.textSecondary }}
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenuItem onSelect={() => onEdit?.(habit)}>
                <Pencil className="h-4 w-4" />
                Edit Habit
              </DropdownMenuItem>

              {habit.isActive && (
                <DropdownMenuItem onSelect={() => onPauseToggle?.(habit)}>
                  {habit.isPaused ? (
                    <>
                      <Play className="h-4 w-4" />
                      Resume Habit
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" />
                      Pause Habit
                    </>
                  )}
                </DropdownMenuItem>
              )}

              <DropdownMenuItem onSelect={() => onArchiveToggle?.(habit)}>
                {habit.isActive ? (
                  <>
                    <Archive className="h-4 w-4" />
                    Archive Habit
                  </>
                ) : (
                  <>
                    <ArchiveRestore className="h-4 w-4" />
                    Restore Habit
                  </>
                )}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onSelect={() => onRequestDelete?.(habit)}
                className="text-[#EF4444] focus:bg-[#EF4444]/15 focus:text-[#EF4444]"
              >
                <Trash2 className="h-4 w-4" />
                Delete Habit
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Optional Description */}
      {habit.description && (
        <p
          className="mt-2.5 line-clamp-2 text-xs sm:text-sm leading-relaxed"
          style={{ color: theme.textSecondary }}
        >
          {habit.description}
        </p>
      )}

      {/* Streak & Today's Status */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold"
            style={{
              backgroundColor: theme.badgeBg,
              color: theme.textPrimary,
            }}
          >
            <Flame className="h-3.5 w-3.5" />
            {habit.stats.currentStreak}{" "}
            {habit.stats.currentStreak === 1 ? "day streak" : "day streak"}
          </span>

          {milestone && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: theme.checkboxDoneBg,
                color: theme.checkboxDoneIcon,
              }}
            >
              <Award className="h-3 w-3" />
              {milestone}d
            </span>
          )}
        </div>

        <span
          className="text-xs font-semibold"
          style={{ color: theme.textSecondary }}
        >
          {statusLabel}
        </span>
      </div>

      {/* Seven-Day Weekly Tracking Indicators (M T W T F S S) */}
      <div
        className="mt-4 grid grid-cols-7 gap-1.5 border-t pt-3"
        style={{ borderColor: theme.border }}
      >
        {weekDates.map((dayStr, idx) => {
          const isFuture = dayStr > todayStr;
          const isToday = dayStr === todayStr;
          const done = completedSet.has(dayStr);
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
          const missedScheduled =
            !isFuture && !isToday && scheduled && !pausedDay && !done;

          let boxStyle: React.CSSProperties;
          let stateLabel: string;

          if (done) {
            boxStyle = {
              backgroundColor: theme.checkboxDoneBg,
              color: theme.checkboxDoneIcon,
            };
            stateLabel = "Completed";
          } else if (isFuture) {
            boxStyle = {
              backgroundColor: "transparent",
              border: `1px dashed ${theme.weekdayFutureBorder}`,
              color: theme.textMuted,
            };
            stateLabel = "Upcoming";
          } else if (pausedDay || !scheduled) {
            boxStyle = {
              backgroundColor: theme.weekdayRestBg,
              color: theme.textMuted,
            };
            stateLabel = pausedDay ? "Paused" : "Unscheduled";
          } else if (missedScheduled) {
            boxStyle = {
              backgroundColor: theme.weekdayPendingBg,
              color: theme.textSecondary,
            };
            stateLabel = "Missed";
          } else {
            boxStyle = {
              backgroundColor: theme.weekdayPendingBg,
              color: theme.textPrimary,
            };
            stateLabel = "Scheduled today";
          }

          if (isToday) {
            boxStyle.boxShadow = `0 0 0 2px ${theme.todayRing}`;
          }

          return (
            <div
              key={dayStr}
              title={`${dayStr}: ${stateLabel}`}
              className="flex flex-col items-center gap-1"
            >
              <span
                className={cn(
                  "text-[10px] leading-none",
                  isToday ? "font-bold underline underline-offset-2" : "font-medium"
                )}
                style={{
                  color: isToday ? theme.textPrimary : theme.textMuted,
                }}
              >
                {MONDAY_WEEK_LABELS[idx]}
              </span>

              <span
                aria-label={`${dayStr} ${stateLabel}`}
                className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[10px] font-semibold transition-all"
                style={boxStyle}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                ) : missedScheduled ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full opacity-60"
                    style={{ backgroundColor: theme.textSecondary }}
                  />
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </article>
  );
}
