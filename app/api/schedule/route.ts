import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { CreateScheduleItemSchema } from "@/lib/validations/schedule";
import {
  getLocalTodayStr,
  getUserTimezone,
  localDateRangeToUtc,
  localDateStrToStorageDate,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const timezone = await getUserTimezone(userId);
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");

    const fromStr = fromParam ?? dateParam ?? getLocalTodayStr(timezone);
    const toStr = toParam ?? dateParam ?? fromStr;

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(fromStr) || !datePattern.test(toStr)) {
      return apiError("Invalid date format. Expected YYYY-MM-DD.", 400);
    }

    const { utcFrom, utcTo } = localDateRangeToUtc(fromStr, toStr, timezone);

    const rows = await db.scheduleItem.findMany({
      where: {
        userId,
        date: { gte: utcFrom, lte: utcTo },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    const items = rows.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      startTime: item.startTime.toISOString(),
      endTime: item.endTime ? item.endTime.toISOString() : null,
      date: storageDateToLocalDateStr(item.date, timezone),
      isCompleted: item.isCompleted,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    }));

    return NextResponse.json({ items });
  } catch (err) {
    return handleUnexpectedError("GET /api/schedule", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = CreateScheduleItemSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const timezone = await getUserTimezone(userId);
    const storageDate = localDateStrToStorageDate(parsed.data.date, timezone);

    const created = await db.scheduleItem.create({
      data: {
        userId,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        startTime: new Date(parsed.data.startTime),
        endTime: parsed.data.endTime ? new Date(parsed.data.endTime) : null,
        date: storageDate,
        isCompleted: false,
      },
    });

    return NextResponse.json(
      {
        item: {
          id: created.id,
          title: created.title,
          description: created.description,
          startTime: created.startTime.toISOString(),
          endTime: created.endTime ? created.endTime.toISOString() : null,
          date: storageDateToLocalDateStr(created.date, timezone),
          isCompleted: created.isCompleted,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleUnexpectedError("POST /api/schedule", err);
  }
}
