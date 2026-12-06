"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Bell, Check, Loader2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { HabitCard } from "./habit-card";
import {
  DEFAULT_HABIT_COLOR,
  HABIT_COLOR_PALETTE,
  getHabitCardTheme,
} from "@/lib/productivity/habit-colors";
import { getWeekDatesFromOffset } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { HabitDTO } from "@/types/productivity";

type FrequencyPreset = "daily" | "weekdays" | "weekends" | "custom";

const MONDAY_WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

function detectPreset(scheduleDays: number[]): {
  preset: FrequencyPreset;
  customDays: number[];
} {
  if (scheduleDays.includes(-1)) {
    return { preset: "daily", customDays: [1, 2, 3, 4, 5] };
  }
  const sorted = [...new Set(scheduleDays)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  const key = sorted.join(",");
  if (sorted.length === 7) return { preset: "daily", customDays: sorted };
  if (key === "1,2,3,4,5") return { preset: "weekdays", customDays: sorted };
  if (key === "0,6") return { preset: "weekends", customDays: sorted };
  return {
    preset: "custom",
    customDays: sorted.length > 0 ? sorted : [1, 3, 5],
  };
}

interface HabitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: HabitDTO | null;
  todayStr?: string;
  onSaved: () => void;
}

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
  todayStr,
  onSaved,
}: HabitFormDialogProps) {
  const isEditing = !!habit;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<FrequencyPreset>("daily");
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [color, setColor] = useState<string>(DEFAULT_HABIT_COLOR);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("08:00");
  const [notificationsSupported, setNotificationsSupported] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" && "Notification" in window;
    setNotificationsSupported(supported);
    if (supported) {
      setPermissionDenied(Notification.permission === "denied");
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (habit) {
      setName(habit.name);
      setDescription(habit.description ?? "");
      setColor(habit.color ?? DEFAULT_HABIT_COLOR);
      const detected = detectPreset(habit.scheduleDays);
      setFrequency(detected.preset);
      setCustomDays(detected.customDays);
      setReminderEnabled(habit.reminderEnabled);
      setReminderTime(habit.reminderTime ?? "08:00");
    } else {
      setName("");
      setDescription("");
      setColor(DEFAULT_HABIT_COLOR);
      setFrequency("daily");
      setCustomDays([1, 2, 3, 4, 5]);
      setReminderEnabled(false);
      setReminderTime("08:00");
    }
  }, [open, habit]);

  const effectiveScheduleDays = useMemo(() => {
    if (frequency === "daily") return [-1];
    if (frequency === "weekdays") return [1, 2, 3, 4, 5];
    if (frequency === "weekends") return [0, 6];
    return customDays;
  }, [frequency, customDays]);

  const previewTodayStr = useMemo(
    () => todayStr ?? format(new Date(), "yyyy-MM-dd"),
    [todayStr]
  );

  const previewWeekDates = useMemo(
    () => getWeekDatesFromOffset(previewTodayStr, 0),
    [previewTodayStr]
  );

  const previewHabit: HabitDTO = useMemo(
    () => ({
      id: habit?.id ?? "preview",
      name: name.trim() || "Wake up early",
      description: description.trim() || null,
      color,
      icon: null,
      isActive: true,
      isPaused: false,
      pausedRanges: [],
      reminderEnabled: notificationsSupported && reminderEnabled,
      reminderTime:
        notificationsSupported && reminderEnabled ? reminderTime : null,
      scheduleDays: effectiveScheduleDays,
      isScheduledToday: true,
      stats: habit?.stats ?? {
        currentStreak: 5,
        longestStreak: 5,
        totalCompletions: 5,
        completionRate30d: 100,
        completedToday: true,
      },
      recentCompletions: {},
      completedDates: [previewWeekDates[0], previewWeekDates[1]],
      createdAt: "",
      updatedAt: "",
    }),
    [
      habit,
      name,
      description,
      color,
      notificationsSupported,
      reminderEnabled,
      reminderTime,
      effectiveScheduleDays,
      previewWeekDates,
    ]
  );

  function toggleCustomDay(dayValue: number) {
    setCustomDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
  }

  async function handleReminderToggle(checked: boolean) {
    if (!notificationsSupported) return;
    if (!checked) {
      setReminderEnabled(false);
      return;
    }

    if (Notification.permission === "granted") {
      setPermissionDenied(false);
      setReminderEnabled(true);
      return;
    }

    if (Notification.permission === "denied") {
      setPermissionDenied(true);
      setReminderEnabled(false);
      return;
    }

    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        setPermissionDenied(false);
        setReminderEnabled(true);
      } else {
        setPermissionDenied(result === "denied");
        setReminderEnabled(false);
      }
    } catch {
      setReminderEnabled(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter a habit name.");
      return;
    }

    if (effectiveScheduleDays.length === 0) {
      setError("Please select at least one scheduled day.");
      return;
    }

    if (reminderEnabled && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime)) {
      setError("Please select a valid reminder time.");
      return;
    }

    setSubmitting(true);
    try {
      const url = isEditing ? `/api/habits/${habit.id}` : "/api/habits";
      const method = isEditing ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        name: name.trim(),
        description: description.trim() || null,
        color,
        scheduleDays: effectiveScheduleDays,
      };

      if (notificationsSupported) {
        payload.reminderEnabled = reminderEnabled;
        payload.reminderTime = reminderEnabled ? reminderTime : null;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to save habit.");
        return;
      }

      onOpenChange(false);
      onSaved();
    } catch {
      setError("Network error while saving habit.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Habit" : "Create New Habit"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your habit details without losing your history."
              : "Keep it small, clear, and easy to stick with."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
              {error}
            </div>
          )}

          {/* 1. Habit Name */}
          <div className="space-y-1.5">
            <Label htmlFor="habit-name">Habit Name</Label>
            <Input
              id="habit-name"
              placeholder="e.g., Wake up early, Gym, Read books"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </div>

          {/* 2. Description (optional) */}
          <div className="space-y-1.5">
            <Label htmlFor="habit-description">Description (optional)</Label>
            <Textarea
              id="habit-description"
              placeholder="e.g., Exercise for 45 minutes every morning."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={2}
            />
          </div>

          {/* 3. Frequency & Scheduled Days */}
          <div className="space-y-2.5">
            <Label>Frequency</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: "daily", label: "Daily" },
                  { id: "weekdays", label: "Weekdays" },
                  { id: "weekends", label: "Weekends" },
                  { id: "custom", label: "Custom days" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrequency(opt.id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors",
                    frequency === opt.id
                      ? "border-[#29D5F2] bg-[#29D5F2]/10 text-[#29D5F2]"
                      : "border-[#1E2630] bg-[#11151B] text-[#A0ADB8] hover:text-[#E2E8F0]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {frequency === "custom" && (
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {MONDAY_WEEKDAYS.map((day) => {
                  const active = customDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCustomDay(day.value)}
                      className={cn(
                        "rounded-lg border py-2 text-xs font-semibold transition-colors",
                        active
                          ? "border-[#29D5F2] bg-[#29D5F2]/15 text-[#29D5F2]"
                          : "border-[#1E2630] bg-[#11151B] text-[#64748B] hover:text-[#A0ADB8]"
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Colour Selection + Live Card Preview */}
          <div className="space-y-3">
            <Label>Habit Colour</Label>
            <div className="grid grid-cols-6 gap-2.5 sm:flex sm:flex-wrap">
              {HABIT_COLOR_PALETTE.map((swatch) => {
                const selected = color.toUpperCase() === swatch.hex.toUpperCase();
                const swatchTheme = getHabitCardTheme(swatch.hex);
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setColor(swatch.hex)}
                    aria-label={`Select ${swatch.name} (${swatch.hex})`}
                    title={swatch.name}
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform",
                      selected
                        ? "scale-110 border-white ring-2 ring-white/30"
                        : "border-transparent opacity-80 hover:scale-105 hover:opacity-100"
                    )}
                    style={{
                      backgroundColor: swatch.hex,
                      color: swatchTheme.textPrimary,
                    }}
                  >
                    {selected && <Check className="h-4 w-4 stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-medium text-[#A0ADB8]">Card Preview</p>
              <HabitCard
                habit={previewHabit}
                todayStr={previewTodayStr}
                weekDates={previewWeekDates}
                preview
              />
            </div>
          </div>

          {/* 5. Optional Reminder (shown only when Notification API is available) */}
          {notificationsSupported && (
            <div className="space-y-2.5 rounded-xl border border-[#1E2630] bg-[#11151B] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4 text-[#29D5F2]" />
                  <div>
                    <Label
                      htmlFor="habit-reminder-switch"
                      className="text-sm font-medium text-[#E2E8F0]"
                    >
                      Daily Reminder
                    </Label>
                    <p className="text-xs text-[#64748B]">
                      Notify at your local time when notifications are allowed.
                    </p>
                  </div>
                </div>
                <Switch
                  id="habit-reminder-switch"
                  checked={reminderEnabled}
                  onCheckedChange={(checked) =>
                    void handleReminderToggle(checked)
                  }
                />
              </div>

              {permissionDenied && (
                <p className="text-xs text-[#F5A623]">
                  Browser notifications are blocked for this site. Enable
                  notifications in your browser settings to use reminders.
                </p>
              )}

              {reminderEnabled && (
                <div className="flex items-center gap-3 pt-1">
                  <Label
                    htmlFor="habit-reminder-time"
                    className="text-xs text-[#A0ADB8]"
                  >
                    Reminder time
                  </Label>
                  <Input
                    id="habit-reminder-time"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="w-36"
                    required
                  />
                </div>
              )}
            </div>
          )}

          {/* 6. Save / Create Habit */}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Habit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
