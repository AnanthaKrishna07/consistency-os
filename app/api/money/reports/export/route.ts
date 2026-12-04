import { NextResponse } from "next/server";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { generateCSVReport } from "@/lib/finance/service";
import { parseLocalDateStr } from "@/lib/productivity/dates";
import type { ReportTransactionType } from "@/types/finance";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const settings = await db.userSettings.findUnique({
      where: { userId },
      select: { timezone: true, currency: true },
    });
    const timezone = settings?.timezone ?? "Asia/Kolkata";
    const currency = settings?.currency ?? "INR";

    const nowZoned = toZonedTime(new Date(), timezone);
    const defaultFrom = format(startOfMonth(nowZoned), "yyyy-MM-dd");
    const defaultTo = format(endOfMonth(nowZoned), "yyyy-MM-dd");

    const { searchParams } = new URL(request.url);
    const fromDate = searchParams.get("fromDate") ?? defaultFrom;
    const toDate = searchParams.get("toDate") ?? defaultTo;
    const typeParam = (searchParams.get("type") ?? "ALL").toUpperCase();

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(fromDate) || !datePattern.test(toDate)) {
      return apiError("Invalid date format. Expected YYYY-MM-DD.", 400);
    }
    if (fromDate > toDate) {
      return apiError("fromDate must be on or before toDate.", 400);
    }

    if (
      typeParam !== "ALL" &&
      typeParam !== "INCOME" &&
      typeParam !== "EXPENSE"
    ) {
      return apiError("type must be ALL, INCOME, or EXPENSE.", 400);
    }

    const csv = await generateCSVReport(
      userId,
      {
        from: parseLocalDateStr(fromDate),
        to: parseLocalDateStr(toDate),
      },
      typeParam as ReportTransactionType,
      timezone,
      currency
    );

    const filename = `consistency-money-${typeParam.toLowerCase()}-${fromDate}-to-${toDate}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/reports/export", err);
  }
}
