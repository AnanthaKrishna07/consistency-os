import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { CreateJournalEntrySchema } from "@/lib/validations/journal";
import {
  getUserTimezone,
  localDateStrToStorageDate,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const timezone = await getUserTimezone(userId);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const mood = searchParams.get("mood")?.trim() ?? "";

    const rows = await db.journalEntry.findMany({
      where: {
        userId,
        ...(mood ? { mood } : {}),
        ...(search
          ? { content: { contains: search, mode: "insensitive" } }
          : {}),
      },
      orderBy: { date: "desc" },
    });

    const entries = rows.map((entry) => ({
      id: entry.id,
      date: storageDateToLocalDateStr(entry.date, timezone),
      content: entry.content,
      mood: entry.mood,
      wordCount: countWords(entry.content),
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    }));

    return NextResponse.json({ entries });
  } catch (err) {
    return handleUnexpectedError("GET /api/journal", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = CreateJournalEntrySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const timezone = await getUserTimezone(userId);
    const storageDate = localDateStrToStorageDate(parsed.data.date, timezone);

    const existing = await db.journalEntry.findUnique({
      where: { userId_date: { userId, date: storageDate } },
      select: { id: true },
    });

    if (existing) {
      return apiError(
        "A journal entry already exists for this date",
        409,
        { existingId: existing.id }
      );
    }

    const created = await db.journalEntry.create({
      data: {
        userId,
        content: parsed.data.content,
        mood: parsed.data.mood ?? null,
        date: storageDate,
      },
    });

    return NextResponse.json(
      {
        entry: {
          id: created.id,
          date: storageDateToLocalDateStr(created.date, timezone),
          content: created.content,
          mood: created.mood,
          wordCount: countWords(created.content),
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleUnexpectedError("POST /api/journal", err);
  }
}
