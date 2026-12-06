import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateHabitSchema } from "@/lib/validations/habit";
import {
  getLocalTodayStr,
  getUserTimezone,
  shiftDateStr,
} from "@/lib/productivity/dates";
import { getHabitDetail } from "@/lib/productivity/habits";
import { normalizePausedRanges } from "@/lib/productivity/streaks";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const timezone = await getUserTimezone(userId);
    const habit = await getHabitDetail(userId, id, timezone);

    if (!habit) {
      return apiError("Habit not found", 404);
    }

    return NextResponse.json({ habit });
  } catch (err) {
    return handleUnexpectedError("GET /api/habits/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;

    const existing = await db.habit.findFirst({
      where: { id, userId },
      select: {
        id: true,
        isPaused: true,
        pausedRanges: true,
        reminderEnabled: true,
        reminderTime: true,
      },
    });
    if (!existing) {
      return apiError("Habit not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateHabitSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const {
      name,
      description,
      color,
      icon,
      scheduleDays,
      isActive,
      isPaused,
      reminderEnabled,
      reminderTime,
    } = parsed.data;

    const timezone = await getUserTimezone(userId);
    const todayStr = getLocalTodayStr(timezone);

    // Track pause ranges cleanly in user's local timezone without altering completions
    let nextPausedRanges = normalizePausedRanges(existing.pausedRanges);
    let pausedRangesChanged = false;

    if (isPaused !== undefined && isPaused !== existing.isPaused) {
      pausedRangesChanged = true;
      if (isPaused) {
        const last = nextPausedRanges[nextPausedRanges.length - 1];
        if (!last || last.to !== null) {
          nextPausedRanges = [...nextPausedRanges, { from: todayStr, to: null }];
        }
      } else {
        const last = nextPausedRanges[nextPausedRanges.length - 1];
        if (last && last.to === null) {
          if (last.from >= todayStr) {
            // Paused and resumed on the same local day -> cancel open range
            nextPausedRanges = nextPausedRanges.slice(0, -1);
          } else {
            nextPausedRanges = [
              ...nextPausedRanges.slice(0, -1),
              { from: last.from, to: shiftDateStr(todayStr, -1) },
            ];
          }
        }
      }
    }

    const nextReminderEnabled =
      reminderEnabled !== undefined ? reminderEnabled : existing.reminderEnabled;
    const nextReminderTime =
      reminderTime !== undefined ? reminderTime : existing.reminderTime;

    await db.$transaction(async (tx) => {
      await tx.habit.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(color !== undefined ? { color } : {}),
          ...(icon !== undefined ? { icon } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
          ...(isPaused !== undefined ? { isPaused } : {}),
          ...(pausedRangesChanged
            ? { pausedRanges: nextPausedRanges as unknown as Prisma.InputJsonValue }
            : {}),
          ...(reminderEnabled !== undefined
            ? {
                reminderEnabled: nextReminderEnabled && Boolean(nextReminderTime),
              }
            : {}),
          ...(reminderTime !== undefined || reminderEnabled === false
            ? {
                reminderTime:
                  nextReminderEnabled && nextReminderTime
                    ? nextReminderTime
                    : null,
              }
            : {}),
        },
      });

      if (scheduleDays !== undefined) {
        const normalizedDays = scheduleDays.includes(-1)
          ? [-1]
          : [...new Set(scheduleDays)].sort((a, b) => a - b);

        await tx.habitSchedule.deleteMany({ where: { habitId: id } });
        await tx.habitSchedule.createMany({
          data: normalizedDays.map((dayOfWeek) => ({
            habitId: id,
            dayOfWeek,
          })),
        });
      }
    });

    const habit = await getHabitDetail(userId, id, timezone);

    return NextResponse.json({ habit });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/habits/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.habit.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Habit not found", 404);
    }

    await db.habit.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/habits/[id]", err);
  }
}
