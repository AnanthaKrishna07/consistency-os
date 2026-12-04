import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { UpdateSettingsSchema } from "@/lib/validations/settings";
import { seedDefaultCategoriesIfNeeded } from "@/lib/finance/categories";

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const [user, existingSettings] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
      }),
      db.userSettings.findUnique({
        where: { userId },
      }),
    ]);

    const settings =
      existingSettings ??
      (await db.userSettings.create({
        data: { userId },
      }));

    return NextResponse.json({ user, settings });
  } catch (err) {
    return handleUnexpectedError("GET /api/settings", err);
  }
}

export async function PATCH(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const body = (await request.json()) as unknown;
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const {
      moneyTrackerEnabled,
      currency,
      timezone,
      budgetWarningThreshold,
      dashboardFinanceWidgets,
    } = parsed.data;

    if (timezone !== undefined && !isValidTimeZone(timezone)) {
      return apiError("Invalid IANA timezone identifier", 400);
    }

    const existing = await db.userSettings.findUnique({
      where: { userId },
    });

    const currentWidgets =
      existing?.dashboardFinanceWidgets &&
      typeof existing.dashboardFinanceWidgets === "object" &&
      !Array.isArray(existing.dashboardFinanceWidgets)
        ? (existing.dashboardFinanceWidgets as Record<string, boolean>)
        : {};

    const nextWidgets = dashboardFinanceWidgets
      ? { ...currentWidgets, ...dashboardFinanceWidgets }
      : undefined;

    const settings = await db.userSettings.upsert({
      where: { userId },
      create: {
        userId,
        moneyTrackerEnabled: moneyTrackerEnabled ?? false,
        currency: currency ?? "INR",
        timezone: timezone ?? "Asia/Kolkata",
        budgetWarningThreshold: budgetWarningThreshold ?? 80,
        dashboardFinanceWidgets: nextWidgets ?? {
          monthlyIncome: true,
          monthlyExpenses: true,
          balance: true,
          savings: true,
          miniChart: true,
        },
      },
      update: {
        ...(moneyTrackerEnabled !== undefined ? { moneyTrackerEnabled } : {}),
        ...(currency !== undefined ? { currency } : {}),
        ...(timezone !== undefined ? { timezone } : {}),
        ...(budgetWarningThreshold !== undefined
          ? { budgetWarningThreshold }
          : {}),
        ...(nextWidgets !== undefined
          ? { dashboardFinanceWidgets: nextWidgets }
          : {}),
      },
    });

    // Seed default financial categories idempotently when Money Tracker is enabled.
    // When disabled, NEVER delete any financial records.
    if (moneyTrackerEnabled === true) {
      await seedDefaultCategoriesIfNeeded(userId);
    }

    return NextResponse.json({ settings });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/settings", err);
  }
}
