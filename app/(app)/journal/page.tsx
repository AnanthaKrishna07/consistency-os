import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getLocalTodayStr,
  getUserTimezone,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import { JournalClient } from "@/components/journal/journal-client";
import type { JournalEntryDTO } from "@/types/productivity";

export const metadata: Metadata = {
  title: "Journal",
};

interface JournalPageProps {
  searchParams: Promise<{ compose?: string }>;
}

export default async function JournalPage({ searchParams }: JournalPageProps) {
  const user = await requireAuth();
  const timezone = await getUserTimezone(user.id);
  const todayStr = getLocalTodayStr(timezone);
  const { compose } = await searchParams;

  const rows = await db.journalEntry.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
  });

  const entries: JournalEntryDTO[] = rows.map((entry) => ({
    id: entry.id,
    date: storageDateToLocalDateStr(entry.date, timezone),
    content: entry.content,
    mood: entry.mood,
    wordCount: entry.content.trim()
      ? entry.content.trim().split(/\s+/).length
      : 0,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  }));

  return (
    <JournalClient
      initialEntries={entries}
      todayStr={todayStr}
      initialComposeDate={compose ?? null}
    />
  );
}
