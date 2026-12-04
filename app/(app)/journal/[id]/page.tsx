import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth-helpers";
import { db } from "@/lib/db";
import {
  getUserTimezone,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";
import { JournalDetailClient } from "@/components/journal/journal-detail-client";

export const metadata: Metadata = {
  title: "Journal Entry",
};

interface JournalDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function JournalDetailPage({
  params,
}: JournalDetailPageProps) {
  const user = await requireAuth();
  const { id } = await params;
  const timezone = await getUserTimezone(user.id);

  const entry = await db.journalEntry.findFirst({
    where: { id, userId: user.id },
  });

  if (!entry) {
    notFound();
  }

  return (
    <JournalDetailClient
      initialEntry={{
        id: entry.id,
        date: storageDateToLocalDateStr(entry.date, timezone),
        content: entry.content,
        mood: entry.mood,
        wordCount: entry.content.trim()
          ? entry.content.trim().split(/\s+/).length
          : 0,
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString(),
      }}
    />
  );
}
