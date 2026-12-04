"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Plus,
  Search,
  BookOpen,
  Sparkles,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import type { JournalEntryDTO } from "@/types/productivity";

export const MOOD_OPTIONS = [
  "Focused",
  "Motivated",
  "Reflective",
  "Grateful",
  "Calm",
  "Energised",
  "Tired",
  "Stressed",
];

interface JournalClientProps {
  initialEntries: JournalEntryDTO[];
  todayStr: string;
  initialComposeDate?: string | null;
}

export function JournalClient({
  initialEntries,
  todayStr,
  initialComposeDate = null,
}: JournalClientProps) {
  const router = useRouter();
  const [entries, setEntries] = useState<JournalEntryDTO[]>(initialEntries);
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState("ALL");
  const [composeOpen, setComposeOpen] = useState(false);

  // Composer state
  const [date, setDate] = useState(todayStr);
  const [mood, setMood] = useState<string>("NONE");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const todayEntry = entries.find((e) => e.date === todayStr) ?? null;

  useEffect(() => {
    if (!initialComposeDate) return;
    const targetDate =
      initialComposeDate === "today" ? todayStr : initialComposeDate;
    const existing = entries.find((e) => e.date === targetDate);
    if (existing) {
      router.push(`/journal/${existing.id}`);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      setDate(targetDate);
      setMood("NONE");
      setContent("");
      setFormError(null);
      setComposeOpen(true);
    }
  }, [initialComposeDate, entries, todayStr, router]);

  function openCompose(targetDate: string) {
    const existing = entries.find((e) => e.date === targetDate);
    if (existing) {
      router.push(`/journal/${existing.id}`);
      return;
    }
    setDate(targetDate);
    setMood("NONE");
    setContent("");
    setFormError(null);
    setComposeOpen(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!content.trim()) {
      setFormError("Please write something before saving.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          mood: mood === "NONE" ? null : mood,
          content: content.trim(),
        }),
      });

      const data = (await res.json()) as {
        entry?: JournalEntryDTO;
        error?: string;
        details?: { existingId?: string };
      };

      if (res.status === 409 && data.details?.existingId) {
        setComposeOpen(false);
        router.push(`/journal/${data.details.existingId}`);
        return;
      }

      if (!res.ok || !data.entry) {
        setFormError(data.error ?? "Failed to create journal entry.");
        return;
      }

      setEntries((prev) =>
        [data.entry!, ...prev].sort((a, b) => b.date.localeCompare(a.date))
      );
      setComposeOpen(false);
      router.refresh();
    } catch {
      setFormError("Network error while saving journal entry.");
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = entries.filter((entry) => {
    if (moodFilter !== "ALL" && entry.mood !== moodFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        entry.content.toLowerCase().includes(q) ||
        entry.date.includes(q) ||
        (entry.mood?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E2E8F0]">Personal Journal</h1>
          <p className="mt-1 text-sm text-[#A0ADB8]">
            Reflect on your days, track moods, and review past insights.
          </p>
        </div>

        <Button onClick={() => openCompose(todayStr)}>
          <Plus className="h-4 w-4" />
          {todayEntry ? "Open Today's Entry" : "Write Today's Entry"}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A5568]" />
          <Input
            placeholder="Search journal entries..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="w-full sm:w-48">
          <Select value={moodFilter} onValueChange={setMoodFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All moods" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Moods</SelectItem>
              {MOOD_OPTIONS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Entries */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="h-10 w-10 text-[#4A5568]" />
            <p className="mt-3 text-base font-medium text-[#E2E8F0]">
              {entries.length === 0
                ? "Your journal is empty"
                : "No matching entries"}
            </p>
            <p className="mt-1 text-sm text-[#4A5568]">
              {entries.length === 0
                ? "Start by capturing a quick reflection for today."
                : "Try adjusting your search query or mood filter."}
            </p>
            {entries.length === 0 && (
              <Button className="mt-4" onClick={() => openCompose(todayStr)}>
                <Plus className="h-4 w-4" />
                Write First Entry
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <Link key={entry.id} href={`/journal/${entry.id}`} className="block">
              <Card className="transition-colors hover:border-[#29D5F2]/50">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#E2E8F0]">
                          {format(
                            parseLocalDateStr(entry.date),
                            "EEEE, MMMM d, yyyy"
                          )}
                        </span>
                        {entry.date === todayStr && (
                          <Badge variant="default" className="text-[10px]">
                            Today
                          </Badge>
                        )}
                        {entry.mood && (
                          <Badge variant="secondary" className="gap-1 text-[11px]">
                            <Sparkles className="h-3 w-3 text-[#9370FF]" />
                            {entry.mood}
                          </Badge>
                        )}
                        <span className="text-xs text-[#4A5568]">
                          {entry.wordCount} words
                        </span>
                      </div>
                      <p className="text-sm text-[#A0ADB8] line-clamp-3 whitespace-pre-line">
                        {entry.content}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#4A5568]" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Compose Dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New Journal Entry</DialogTitle>
            <DialogDescription>
              One reflection per day. Write freely — you can edit anytime.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="journal-date">Date</Label>
                <Input
                  id="journal-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mood (optional)</Label>
                <Select value={mood} onValueChange={setMood}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select mood" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">No mood tag</SelectItem>
                    {MOOD_OPTIONS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="journal-content">Reflection</Label>
              <Textarea
                id="journal-content"
                placeholder="How did today go? What went well, and what will you improve tomorrow?"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setComposeOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Entry"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
