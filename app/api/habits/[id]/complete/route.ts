import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import {
  CompleteHabitSchema,
  UncompleteHabitSchema,
} from "@/lib/validations/habit";
import {
  getLocalTodayStr,
  getUserTimezone,
  localDateStrToStorageDate,
} from "@/lib/productivity/dates";
import { getHabitDetail } from "@/lib/productivity/habits";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id: habitId } = await context.params;

    const habitOwner = await db.habit.findFirst({
      where: { id: habitId, userId },
      select: { id: true },
    });
    if (!habitOwner) {
      return apiError("Habit not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = CompleteHabitSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const timezone = await getUserTimezone(userId);
    const todayStr = getLocalTodayStr(timezone);
    if (parsed.data.date > todayStr) {
      return apiError("Cannot log completions for future dates.", 400);
    }

    const completedOn = localDateStrToStorageDate(parsed.data.date, timezone);

    await db.habitCompletion.upsert({
      where: {
        habitId_completedOn: {
          habitId,
          completedOn,
        },
      },
      create: {
        habitId,
        userId,
        completedOn,
        note: parsed.data.note ?? null,
      },
      update: {
        ...(parsed.data.note !== undefined ? { note: parsed.data.note } : {}),
      },
    });

    const habit = await getHabitDetail(userId, habitId, timezone);
    return NextResponse.json({ habit });
  } catch (err) {
    return handleUnexpectedError("POST /api/habits/[id]/complete", err);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id: habitId } = await context.params;

    const habitOwner = await db.habit.findFirst({
      where: { id: habitId, userId },
      select: { id: true },
    });
    if (!habitOwner) {
      return apiError("Habit not found", 404);
    }

    const { searchParams } = new URL(request.url);
    const queryDate = searchParams.get("date");

    let rawInput: unknown = queryDate ? { date: queryDate } : undefined;
    if (!rawInput) {
      try {
        rawInput = (await request.json()) as unknown;
      } catch {
        rawInput = {};
      }
    }

    const parsed = UncompleteHabitSchema.safeParse(rawInput);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const timezone = await getUserTimezone(userId);
    const todayStr = getLocalTodayStr(timezone);
    if (parsed.data.date > todayStr) {
      return apiError("Cannot log completions for future dates.", 400);
    }

    const completedOn = localDateStrToStorageDate(parsed.data.date, timezone);

    await db.habitCompletion.deleteMany({
      where: {
        habitId,
        userId,
        completedOn,
      },
    });

    const habit = await getHabitDetail(userId, habitId, timezone);
    return NextResponse.json({ habit });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/habits/[id]/complete", err);
  }
}
