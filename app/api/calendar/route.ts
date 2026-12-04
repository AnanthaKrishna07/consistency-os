import { NextResponse } from "next/server";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { getLocalTodayStr, getUserTimezone } from "@/lib/productivity/dates";
import { getMonthlyCalendarData } from "@/lib/productivity/calendar";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const timezone = await getUserTimezone(userId);
    const { searchParams } = new URL(request.url);
    const monthParam =
      searchParams.get("month") ?? getLocalTodayStr(timezone).slice(0, 7);

    if (!/^\d{4}-\d{2}$/.test(monthParam)) {
      return apiError("Invalid month format. Expected YYYY-MM.", 400);
    }

    const calendar = await getMonthlyCalendarData(userId, monthParam, timezone);
    return NextResponse.json({ calendar });
  } catch (err) {
    return handleUnexpectedError("GET /api/calendar", err);
  }
}
