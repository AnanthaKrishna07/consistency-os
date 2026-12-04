import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateJournalEntrySchema } from "@/lib/validations/journal";
import {
  getUserTimezone,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const entry = await db.journalEntry.findFirst({
      where: { id, userId },
    });
    if (!entry) {
      return apiError("Journal entry not found", 404);
    }

    const timezone = await getUserTimezone(userId);
    return NextResponse.json({
      entry: {
        id: entry.id,
        date: storageDateToLocalDateStr(entry.date, timezone),
        content: entry.content,
        mood: entry.mood,
        wordCount: countWords(entry.content),
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleUnexpectedError("GET /api/journal/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.journalEntry.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Journal entry not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateJournalEntrySchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const updated = await db.journalEntry.update({
      where: { id },
      data: {
        ...(parsed.data.content !== undefined
          ? { content: parsed.data.content }
          : {}),
        ...(parsed.data.mood !== undefined ? { mood: parsed.data.mood } : {}),
      },
    });

    const timezone = await getUserTimezone(userId);
    return NextResponse.json({
      entry: {
        id: updated.id,
        date: storageDateToLocalDateStr(updated.date, timezone),
        content: updated.content,
        mood: updated.mood,
        wordCount: countWords(updated.content),
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/journal/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.journalEntry.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Journal entry not found", 404);
    }

    await db.journalEntry.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/journal/[id]", err);
  }
}
