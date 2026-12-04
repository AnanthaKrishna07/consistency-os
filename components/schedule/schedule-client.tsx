"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
  Pencil,
  Trash2,
  CalendarDays,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseLocalDateStr, shiftDateStr } from "@/lib/productivity/dates";
import { cn } from "@/lib/utils";
import type { ScheduleItemDTO } from "@/types/productivity";

interface ScheduleClientProps {
  initialDateStr: string;
  todayStr: string;
  timezone: string;
  initialItems: ScheduleItemDTO[];
}

function localTimeInputToIso(
  dateStr: string,
  timeStr: string,
  timezone: string
): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const localDt = new Date(y, m - 1, d, hh, mm, 0, 0);
  return fromZonedTime(localDt, timezone).toISOString();
}

function isoToTimeInput(iso: string, timezone: string): string {
  return format(toZonedTime(new Date(iso), timezone), "HH:mm");
}

export function ScheduleClient({
  initialDateStr,
  todayStr,
  timezone,
  initialItems,
}: ScheduleClientProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(initialDateStr);
  const [items, setItems] = useState<ScheduleItemDTO[]>(initialItems);
  const [loadingDate, setLoadingDate] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ScheduleItemDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [formDate, setFormDate] = useState(initialDateStr);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadDate(dateStr: string) {
    setSelectedDate(dateStr);
    setLoadingDate(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/schedule?date=${dateStr}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { items: ScheduleItemDTO[] };
      setItems(data.items);
    } catch {
      setErrorMsg("Failed to load schedule for this day.");
    } finally {
      setLoadingDate(false);
    }
  }

  function openCreateDialog() {
    setEditingItem(null);
    setTitle("");
    setDescription("");
    setFormDate(selectedDate);
    setStartTime("09:00");
    setEndTime("10:00");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: ScheduleItemDTO) {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setFormDate(item.date);
    setStartTime(isoToTimeInput(item.startTime, timezone));
    setEndTime(item.endTime ? isoToTimeInput(item.endTime, timezone) : "");
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError("Title is required.");
      return;
    }

    const startIso = localTimeInputToIso(formDate, startTime, timezone);
    const endIso = endTime
      ? localTimeInputToIso(formDate, endTime, timezone)
      : null;

    if (endIso && new Date(endIso) <= new Date(startIso)) {
      setFormError("End time must be after start time.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingItem
        ? `/api/schedule/${editingItem.id}`
        : "/api/schedule";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          date: formDate,
          startTime: startIso,
          endTime: endIso,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Failed to save schedule item.");
        return;
      }

      setDialogOpen(false);
      await loadDate(formDate);
      router.refresh();
    } catch {
      setFormError("Network error while saving item.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleComplete(item: ScheduleItemDTO) {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/schedule/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !item.isCompleted }),
      });
      if (!res.ok) throw new Error("Failed");
      await loadDate(selectedDate);
      router.refresh();
    } catch {
      setErrorMsg("Could not update item status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: ScheduleItemDTO) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/schedule/${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      await loadDate(selectedDate);
      router.refresh();
    } catch {
      setErrorMsg("Could not delete schedule item.");
    } finally {
      setBusyId(null);
    }
  }

  const completedCount = items.filter((i) => i.isCompleted).length;
  const pct =
    items.length === 0 ? 0 : Math.round((completedCount / items.length) * 100);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Schedule</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Time-block your day and check off tasks as you go.
          </p>
        </div>

        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          Add Time Block
        </Button>
      </div>

      {/* Date Navigation */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => loadDate(shiftDateStr(selectedDate, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="min-w-0 px-2">
              <p className="text-sm font-semibold text-[#E2E8F0]">
                {format(parseLocalDateStr(selectedDate), "EEEE, MMM d, yyyy")}
              </p>
              <p className="text-xs text-[#4A5568]">
                {selectedDate === todayStr ? "Today" : selectedDate}
              </p>
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={() => loadDate(shiftDateStr(selectedDate, 1))}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {selectedDate !== todayStr && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadDate(todayStr)}
              >
                Today
              </Button>
            )}
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) loadDate(e.target.value);
              }}
              className="w-auto"
              aria-label="Jump to date"
            />
          </div>
        </CardContent>
      </Card>

      {/* Progress bar */}
      {items.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#A0ADB8]">
            <span>
              {completedCount} of {items.length} tasks completed
            </span>
            <span className="text-[#29D5F2] font-medium">{pct}%</span>
          </div>
          <Progress value={pct} className="h-2" />
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {/* Timeline List */}
      {loadingDate ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-xl border border-[#1E2630] bg-[#151B23]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CalendarDays className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              Nothing scheduled for{" "}
              {selectedDate === todayStr ? "today" : selectedDate}
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              Add your first time block or task for this day.
            </p>
            <Button className="mt-4" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Add Time Block
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const startLabel = format(
              toZonedTime(new Date(item.startTime), timezone),
              "h:mm a"
            );
            const endLabel = item.endTime
              ? format(
                  toZonedTime(new Date(item.endTime), timezone),
                  "h:mm a"
                )
              : null;

            return (
              <Card
                key={item.id}
                className={cn(
                  "transition-colors",
                  item.isCompleted && "opacity-75"
                )}
              >
                <CardContent className="flex items-start gap-3 p-4">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleToggleComplete(item)}
                    aria-label={`Toggle ${item.title}`}
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                      item.isCompleted
                        ? "border-[#29D5F2] bg-[#29D5F2] text-[#080A0D]"
                        : "border-[#4A5568] hover:border-[#29D5F2]"
                    )}
                  >
                    {item.isCompleted && <Check className="h-4 w-4 stroke-[3]" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-[#11151B] px-2 py-0.5 text-xs font-medium text-[#29D5F2]">
                        <Clock className="h-3 w-3" />
                        {startLabel}
                        {endLabel ? ` – ${endLabel}` : ""}
                      </span>
                      <p
                        className={cn(
                          "text-sm font-semibold",
                          item.isCompleted
                            ? "text-[#4A5568] line-through"
                            : "text-[#E2E8F0]"
                        )}
                      >
                        {item.title}
                      </p>
                    </div>
                    {item.description && (
                      <p className="mt-1.5 text-sm text-[#A0ADB8]">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(item)}
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId === item.id}
                      onClick={() => handleDelete(item)}
                      title="Delete"
                      className="hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
              {editingItem ? "Edit Schedule Item" : "New Schedule Item"}
            </DialogTitle>
            <DialogDescription>
              Schedule a time block in your local timezone ({timezone}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sched-title">Title</Label>
              <Input
                id="sched-title"
                placeholder="e.g., Deep work block"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sched-date">Date</Label>
              <Input
                id="sched-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sched-start">Start Time</Label>
                <Input
                  id="sched-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sched-end">End Time (optional)</Label>
                <Input
                  id="sched-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sched-desc">Notes (optional)</Label>
              <Textarea
                id="sched-desc"
                placeholder="Details or agenda..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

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
                ) : editingItem ? (
                  "Save Changes"
                ) : (
                  "Add Block"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
