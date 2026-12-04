import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateGoalSchema } from "@/lib/validations/goal";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getGoalsWithProgress } from "@/lib/productivity/goals";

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
    const goals = await getGoalsWithProgress(userId, timezone);
    const goal = goals.find((g) => g.id === id);

    if (!goal) {
      return apiError("Goal not found", 404);
    }

    return NextResponse.json({ goal });
  } catch (err) {
    return handleUnexpectedError("GET /api/goals/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.goal.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Goal not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateGoalSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { title, description, type, status, dueDate, habitIds } = parsed.data;
    const uniqueHabitIds =
      habitIds !== undefined ? [...new Set(habitIds)] : undefined;

    if (uniqueHabitIds && uniqueHabitIds.length > 0) {
      const ownedCount = await db.habit.count({
        where: { id: { in: uniqueHabitIds }, userId },
      });
      if (ownedCount !== uniqueHabitIds.length) {
        return apiError("One or more selected habits were not found", 400);
      }
    }

    await db.$transaction(async (tx) => {
      await tx.goal.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(type !== undefined ? { type } : {}),
          ...(status !== undefined ? { status } : {}),
          ...(dueDate !== undefined
            ? { dueDate: dueDate ? new Date(dueDate) : null }
            : {}),
        },
      });

      if (uniqueHabitIds !== undefined) {
        await tx.goalHabit.deleteMany({ where: { goalId: id } });
        if (uniqueHabitIds.length > 0) {
          await tx.goalHabit.createMany({
            data: uniqueHabitIds.map((habitId) => ({
              goalId: id,
              habitId,
            })),
          });
        }
      }
    });

    const timezone = await getUserTimezone(userId);
    const goals = await getGoalsWithProgress(userId, timezone);
    const goal = goals.find((g) => g.id === id) ?? null;

    return NextResponse.json({ goal });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/goals/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.goal.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Goal not found", 404);
    }

    await db.goal.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/goals/[id]", err);
  }
}
