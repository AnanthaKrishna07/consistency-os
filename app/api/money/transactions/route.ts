import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal } from "@/lib/finance/decimal";
import {
  getFilteredTransactions,
  serializeTransaction,
} from "@/lib/finance/queries";
import { getUserTimezone } from "@/lib/productivity/dates";
import {
  CreateTransactionSchema,
  TransactionFiltersSchema,
} from "@/lib/validations/transaction";

export async function GET(request: Request) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { searchParams } = new URL(request.url);
    const rawFilters = Object.fromEntries(searchParams.entries());
    const parsed = TransactionFiltersSchema.safeParse(rawFilters);
    if (!parsed.success) {
      return apiError(
        "Invalid filter parameters",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const timezone = await getUserTimezone(userId);
    const data = await getFilteredTransactions(userId, timezone, parsed.data);

    return NextResponse.json(data);
  } catch (err) {
    return handleUnexpectedError("GET /api/money/transactions", err);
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
    const parsed = CreateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const {
      title,
      amount,
      type,
      categoryId,
      paymentMethod,
      occurredAt,
      description,
      notes,
      idempotencyKey,
    } = parsed.data;

    // 1. Check idempotency first to prevent duplicate submissions
    const duplicate = await db.financialTransaction.findUnique({
      where: {
        userId_idempotencyKey: { userId, idempotencyKey },
      },
      include: { category: { select: { name: true, icon: true, color: true } } },
    });

    if (duplicate) {
      return NextResponse.json(
        {
          error: "Duplicate transaction submission detected",
          transaction: serializeTransaction(duplicate),
        },
        { status: 409 }
      );
    }

    // 2. Verify category ownership, active status, and matching type
    const category = await db.financialCategory.findFirst({
      where: {
        id: categoryId,
        OR: [{ userId }, { userId: null }],
        isArchived: false,
      },
      select: { id: true, type: true },
    });

    if (!category) {
      return apiError("Selected category was not found or is archived", 400);
    }

    if (category.type !== type) {
      return apiError(
        `Selected category belongs to ${category.type}, not ${type}`,
        400
      );
    }

    const created = await db.financialTransaction.create({
      data: {
        userId,
        title,
        amount: serializeDecimal(amount),
        type,
        categoryId,
        paymentMethod,
        occurredAt: new Date(occurredAt),
        description: description ?? null,
        notes: notes ?? null,
        idempotencyKey,
      },
      include: { category: { select: { name: true, icon: true, color: true } } },
    });

    return NextResponse.json(
      { transaction: serializeTransaction(created) },
      { status: 201 }
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return apiError("Duplicate transaction submission detected", 409);
    }
    return handleUnexpectedError("POST /api/money/transactions", err);
  }
}
