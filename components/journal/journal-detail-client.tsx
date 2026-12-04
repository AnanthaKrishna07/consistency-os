"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Save, Trash2, Loader2, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MOOD_OPTIONS } from "./journal-client";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import type { JournalEntryDTO } from "@/types/productivity";

interface JournalDetailClientProps {
  initialEntry: JournalEntryDTO;
}

export function JournalDetailClient({
  initialEntry,
}: JournalDetailClientProps) {
  const router = useRouter();
  const [content, setContent] = useState(initialEntry.content);
  const [mood, setMood] = useState<string>(initialEntry.mood ?? "NONE");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);

    if (!content.trim()) {
      setErrorMsg("Journal content cannot be empty.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/journal/${initialEntry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          mood: mood === "NONE" ? null : mood,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setSavedNotice(true);
      router.refresh();
    } catch {
      setErrorMsg("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this journal entry? This cannot be undone.")) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/journal/${initialEntry.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      router.push("/journal");
      router.refresh();
    } catch {
      setErrorMsg("Failed to delete entry.");
      setDeleting(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/journal"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A0ADB8] hover:text-[#29D5F2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Journal
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#E2E8F0]">
            {format(
              parseLocalDateStr(initialEntry.date),
              "EEEE, MMMM d, yyyy"
            )}
          </h1>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={deleting}
          onClick={handleDelete}
          className="text-[#EF4444] hover:text-[#EF4444]"
        >
          <Trash2 className="h-4 w-4" />
          Delete Entry
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-2.5 text-sm text-[#EF4444]">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-[#37D99A]/30 bg-[#37D99A]/10 px-4 py-2.5 text-sm text-[#37D99A]">
          <Check className="h-4 w-4" />
          Entry saved.
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Entry Editor</CardTitle>
            <span className="text-xs text-[#4A5568]">
              {wordCount} words • {content.length} chars
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="max-w-xs space-y-1.5">
              <Label>Mood</Label>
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

            <div className="space-y-1.5">
              <Label htmlFor="entry-content">Content</Label>
              <Textarea
                id="entry-content"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setSavedNotice(false);
                }}
                rows={14}
                className="leading-relaxed"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
