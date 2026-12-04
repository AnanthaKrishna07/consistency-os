import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { CreateGoalSchema } from "@/lib/validations/goal";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getGoalsWithProgress } from "@/lib/productivity/goals";

export async function GET() {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const timezone = await getUserTimezone(userId);
    const goals = await getGoalsWithProgress(userId, timezone);

    return NextResponse.json({ goals });
  } catch (err) {
    return handleUnexpectedError("GET /api/goals", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = CreateGoalSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { title, description, type, dueDate, habitIds } = parsed.data;
    const uniqueHabitIds = [...new Set(habitIds)];

    if (uniqueHabitIds.length > 0) {
      const ownedCount = await db.habit.count({
        where: { id: { in: uniqueHabitIds }, userId },
      });
      if (ownedCount !== uniqueHabitIds.length) {
        return apiError("One or more selected habits were not found", 400);
      }
    }

    const created = await db.$transaction(async (tx) => {
      return tx.goal.create({
        data: {
          userId,
          title,
          description: description ?? null,
          type,
          status: "IN_PROGRESS",
          dueDate: dueDate ? new Date(dueDate) : null,
          ...(uniqueHabitIds.length > 0
            ? {
                goalHabits: {
                  create: uniqueHabitIds.map((habitId) => ({ habitId })),
                },
              }
            : {}),
        },
        select: { id: true },
      });
    });

    const timezone = await getUserTimezone(userId);
    const goals = await getGoalsWithProgress(userId, timezone);
    const goal = goals.find((g) => g.id === created.id) ?? null;

    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    return handleUnexpectedError("POST /api/goals", err);
  }
}
