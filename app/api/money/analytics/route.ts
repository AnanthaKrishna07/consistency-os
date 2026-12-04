import { NextResponse } from "next/server";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { getSerializedFinancialAnalytics } from "@/lib/finance/queries";
import { getUserTimezone } from "@/lib/productivity/dates";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const timezone = await getUserTimezone(userId);
    const nowZoned = toZonedTime(new Date(), timezone);
    const defaultFrom = format(startOfMonth(nowZoned), "yyyy-MM-dd");
    const defaultTo = format(endOfMonth(nowZoned), "yyyy-MM-dd");

    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate") ?? defaultFrom;
    const toDate = searchParams.get("toDate") ?? defaultTo;
    const monthsParam = Number(searchParams.get("months") ?? "6");
    const months = Number.isFinite(monthsParam) ? monthsParam : 6;

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(fromDate) || !datePattern.test(toDate)) {
      return apiError("Invalid date format. Expected YYYY-MM-DD.", 400);
    }
    if (fromDate > toDate) {
      return apiError("fromDate must be on or before toDate.", 400);
    }

    const analytics = await getSerializedFinancialAnalytics(userId, timezone, {
      fromDate,
      toDate,
      months,
    });

    return NextResponse.json({ analytics });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/analytics", err);
  }
}
