import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateHabitSchema } from "@/lib/validations/habit";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getHabitDetail } from "@/lib/productivity/habits";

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
      select: { id: true },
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

    const { name, description, color, icon, scheduleDays, isActive } =
      parsed.data;

    await db.$transaction(async (tx) => {
      await tx.habit.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(color !== undefined ? { color } : {}),
          ...(icon !== undefined ? { icon } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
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

    const timezone = await getUserTimezone(userId);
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
