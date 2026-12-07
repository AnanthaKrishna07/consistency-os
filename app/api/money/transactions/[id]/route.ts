import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiError, handleUnexpectedError, requireApiUserId } from "@/lib/api-utils";
import { requireMoneyModuleApi } from "@/lib/finance/guard";
import { serializeDecimal } from "@/lib/finance/decimal";
import { serializeTransaction } from "@/lib/finance/queries";
import { UpdateTransactionSchema } from "@/lib/validations/transaction";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const tx = await db.financialTransaction.findFirst({
      where: { id, userId },
      include: { category: { select: { name: true, icon: true, color: true } } },
    });

    if (!tx) {
      return apiError("Transaction not found", 404);
    }

    return NextResponse.json({ transaction: serializeTransaction(tx) });
  } catch (err) {
    return handleUnexpectedError("GET /api/money/transactions/[id]", err);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const existing = await db.financialTransaction.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return apiError("Transaction not found", 404);
    }

    const body = (await request.json()) as unknown;
    const parsed = UpdateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const nextType = parsed.data.type ?? existing.type;
    const nextCategoryId = parsed.data.categoryId ?? existing.categoryId;

    const category = await db.financialCategory.findFirst({
      where: {
        id: nextCategoryId,
        OR: [{ userId }, { userId: null }],
      },
      select: { id: true, type: true, isArchived: true },
    });

    if (!category) {
      return apiError("Selected category was not found", 400);
    }

    if (
      parsed.data.categoryId !== undefined &&
      category.isArchived &&
      parsed.data.categoryId !== existing.categoryId
    ) {
      return apiError("Cannot assign an archived category", 400);
    }

    if (category.type !== nextType) {
      return apiError(
        `Category belongs to ${category.type}, which does not match ${nextType}`,
        400
      );
    }

    const updated = await db.financialTransaction.update({
      where: { id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.amount !== undefined
          ? { amount: serializeDecimal(parsed.data.amount) }
          : {}),
        ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
        ...(parsed.data.categoryId !== undefined
          ? { categoryId: parsed.data.categoryId }
          : {}),
        ...(parsed.data.paymentMethod !== undefined
          ? { paymentMethod: parsed.data.paymentMethod }
          : {}),
        ...(parsed.data.occurredAt !== undefined
          ? { occurredAt: new Date(parsed.data.occurredAt) }
          : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      },
      include: { category: { select: { name: true, icon: true, color: true } } },
    });

    return NextResponse.json({ transaction: serializeTransaction(updated) });
  } catch (err) {
    return handleUnexpectedError("PATCH /api/money/transactions/[id]", err);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const authResult = await requireApiUserId();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const moduleGuard = await requireMoneyModuleApi(userId);
    if (moduleGuard) return moduleGuard;

    const { id } = await context.params;
    const existing = await db.financialTransaction.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      return apiError("Transaction not found", 404);
    }

    await db.financialTransaction.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleUnexpectedError("DELETE /api/money/transactions/[id]", err);
  }
}
