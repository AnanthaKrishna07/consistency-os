import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal } from "@/lib/finance/decimal";
import { getSerializedSavingsGoals } from "@/lib/finance/queries";
import { CreateSavingsGoalSchema } from "@/lib/validations/savings";

export async function GET() {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const goals = await getSerializedSavingsGoals(userId);
    return NextResponse.json({ goals });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/savings", err);
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const body = (await request.json()) as unknown;
    const parsed = CreateSavingsGoalSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const created = await db.savingsGoal.create({
      data: {
        userId,
        name: parsed.data.name,
        targetAmount: serializeDecimal(parsed.data.targetAmount),
        currentAmount: "0.00",
        targetDate: parsed.data.targetDate
          ? new Date(parsed.data.targetDate)
          : null,
        description: parsed.data.description ?? null,
        isCompleted: false,
      },
      select: { id: true },
    });

    const goals = await getSerializedSavingsGoals(userId);
    const goal = goals.find((g) => g.goalId === created.id) ?? null;

    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    return handleUnexpectedError("POST /api/money/savings", err);
  }
}
