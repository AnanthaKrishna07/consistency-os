"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { HabitDTO } from "@/types/productivity";

const COLOR_PALETTE = [
  "#29D5F2",
  "#37D99A",
  "#9370FF",
  "#367CF7",
  "#F5A623",
  "#F97316",
  "#EF4444",
];

const WEEKDAYS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

interface HabitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: HabitDTO | null;
  onSaved: () => void;
}

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
  onSaved,
}: HabitFormDialogProps) {
  const isEditing = !!habit;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [isDaily, setIsDaily] = useState(true);
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (habit) {
      setName(habit.name);
      setDescription(habit.description ?? "");
      setColor(habit.color ?? COLOR_PALETTE[0]);
      const daily = habit.scheduleDays.includes(-1);
      setIsDaily(daily);
      setSelectedDays(
        daily ? [1, 2, 3, 4, 5] : habit.scheduleDays.filter((d) => d >= 0)
      );
    } else {
      setName("");
      setDescription("");
      setColor(COLOR_PALETTE[0]);
      setIsDaily(true);
      setSelectedDays([1, 2, 3, 4, 5]);
    }
  }, [open, habit]);

  function toggleDay(dayValue: number) {
    setSelectedDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Habit name is required.");
      return;
    }

    const scheduleDays = isDaily ? [-1] : selectedDays;
    if (scheduleDays.length === 0) {
      setError("Please select at least one scheduled day.");
      return;
    }

    setSubmitting(true);
    try {
      const url = isEditing ? `/api/habits/${habit.id}` : "/api/habits";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          color,
          scheduleDays,
        }),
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Habit" : "Create New Habit"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your habit details and weekly schedule."
              : "Define a habit and choose which days you want to commit to it."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="habit-name">Name</Label>
            <Input
              id="habit-name"
              placeholder="e.g., Morning Meditation"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-description">Description (optional)</Label>
            <Textarea
              id="habit-description"
              placeholder="Why this habit matters or minimum target..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PALETTE.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-transform",
                    color === swatch
                      ? "scale-110 border-white"
                      : "border-transparent opacity-70 hover:opacity-100"
                  )}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Schedule</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsDaily(true)}
                className={cn(
                  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  isDaily
                    ? "border-[#29D5F2] bg-[#29D5F2]/10 text-[#29D5F2]"
                    : "border-[#1E2630] bg-[#11151B] text-[#A0ADB8]"
                )}
              >
                Every Day
              </button>
              <button
                type="button"
                onClick={() => setIsDaily(false)}
                className={cn(
                  "flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  !isDaily
                    ? "border-[#29D5F2] bg-[#29D5F2]/10 text-[#29D5F2]"
                    : "border-[#1E2630] bg-[#11151B] text-[#A0ADB8]"
                )}
              >
                Specific Days
              </button>
            </div>

            {!isDaily && (
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {WEEKDAYS.map((day) => {
                  const active = selectedDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={cn(
                        "rounded-lg border py-2 text-xs font-semibold transition-colors",
                        active
                          ? "border-[#29D5F2] bg-[#29D5F2]/15 text-[#29D5F2]"
                          : "border-[#1E2630] bg-[#11151B] text-[#4A5568] hover:text-[#A0ADB8]"
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isEditing ? (
                "Save Changes"
              ) : (
                "Create Habit"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
