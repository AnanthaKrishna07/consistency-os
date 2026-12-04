import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { CreateHabitSchema } from "@/lib/validations/habit";
import { getUserTimezone } from "@/lib/productivity/dates";
import { getHabitsWithStats, getHabitDetail } from "@/lib/productivity/habits";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";

    const timezone = await getUserTimezone(userId);
    const habits = await getHabitsWithStats(userId, timezone, includeInactive);

    return NextResponse.json({ habits });
  } catch (err) {
    return handleUnexpectedError("GET /api/habits", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = CreateHabitSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const { name, description, color, icon, scheduleDays } = parsed.data;
    const normalizedDays = scheduleDays.includes(-1)
      ? [-1]
      : [...new Set(scheduleDays)].sort((a, b) => a - b);

    const created = await db.$transaction(async (tx) => {
      return tx.habit.create({
        data: {
          userId,
          name,
          description: description ?? null,
          color: color ?? "#29D5F2",
          icon: icon ?? "Target",
          isActive: true,
          schedules: {
            create: normalizedDays.map((dayOfWeek) => ({ dayOfWeek })),
          },
        },
        select: { id: true },
      });
    });

    const timezone = await getUserTimezone(userId);
    const habit = await getHabitDetail(userId, created.id, timezone);

    return NextResponse.json({ habit }, { status: 201 });
  } catch (err) {
    return handleUnexpectedError("POST /api/habits", err);
  }
}
