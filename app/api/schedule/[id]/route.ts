import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateScheduleItemSchema } from "@/lib/validations/schedule";
import {
  getUserTimezone,
  localDateStrToStorageDate,
  storageDateToLocalDateStr,
} from "@/lib/productivity/dates";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const item = await db.scheduleItem.findFirst({
      where: { id, userId },
    });
    if (!item) {
      return apiError("Schedule item not found", 404);
    }

    const timezone = await getUserTimezone(userId);
    return NextResponse.json({
      item: {
        id: item.id,
        title: item.title,
        description: item.description,
        startTime: item.startTime.toISOString(),
        endTime: item.endTime ? item.endTime.toISOString() : null,
        date: storageDateToLocalDateStr(item.date, timezone),
        isCompleted: item.isCompleted,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleUnexpectedError("GET /api/schedule/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.scheduleItem.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      return apiError("Schedule item not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateScheduleItemSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const nextStart = parsed.data.startTime
      ? new Date(parsed.data.startTime)
      : existing.startTime;
    const nextEnd =
      parsed.data.endTime === undefined
        ? existing.endTime
        : parsed.data.endTime === null
          ? null
          : new Date(parsed.data.endTime);

    if (nextEnd && nextEnd <= nextStart) {
      return apiError("End time must be after start time", 400);
    }

    const timezone = await getUserTimezone(userId);
    const updated = await db.scheduleItem.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.startTime !== undefined ? { startTime: nextStart } : {}),
        ...(parsed.data.endTime !== undefined ? { endTime: nextEnd } : {}),
        ...(parsed.data.date !== undefined
          ? { date: localDateStrToStorageDate(parsed.data.date, timezone) }
          : {}),
        ...(parsed.data.isCompleted !== undefined
          ? { isCompleted: parsed.data.isCompleted }
          : {}),
      },
    });

    return NextResponse.json({
      item: {
        id: updated.id,
        title: updated.title,
        description: updated.description,
        startTime: updated.startTime.toISOString(),
        endTime: updated.endTime ? updated.endTime.toISOString() : null,
        date: storageDateToLocalDateStr(updated.date, timezone),
        isCompleted: updated.isCompleted,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/schedule/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const { id } = await context.params;
    const existing = await db.scheduleItem.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      return apiError("Schedule item not found", 404);
    }

    await db.scheduleItem.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/schedule/[id]", err);
  }
}
