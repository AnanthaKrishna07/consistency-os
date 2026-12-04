import { describe, it, expect } from "vitest";
import {
  CreateTransactionSchema,
  TransactionFiltersSchema,
} from "@/lib/validations/transaction";
import {
  CreateCategorySchema,
  UpdateCategorySchema,
} from "@/lib/validations/category";

describe("Transaction & Category validation schemas", () => {
  it("accepts valid transaction payload with UUID idempotencyKey", () => {
    const res = CreateTransactionSchema.safeParse({
      title: "Grocery run",
      amount: "1450.50",
      type: "EXPENSE",
      categoryId: "cmwqv5ule0000v2rkllj2mbmi",
      paymentMethod: "UPI",
      occurredAt: "2026-12-04T09:00:00.000Z",
      idempotencyKey: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(res.success).toBe(true);
  });

  it("rejects zero, negative, or >2 decimal transaction amounts", () => {
    const base = {
      title: "Invalid",
      type: "EXPENSE",
      categoryId: "cmwqv5ule0000v2rkllj2mbmi",
      paymentMethod: "CASH",
      occurredAt: "2026-12-04T09:00:00.000Z",
      idempotencyKey: "550e8400-e29b-41d4-a716-446655440000",
    };

    expect(
      CreateTransactionSchema.safeParse({ ...base, amount: "0" }).success
    ).toBe(false);
    expect(
      CreateTransactionSchema.safeParse({ ...base, amount: "-10.00" }).success
    ).toBe(false);
    expect(
      CreateTransactionSchema.safeParse({ ...base, amount: "10.123" }).success
    ).toBe(false);
  });

  it("requires a valid UUID idempotencyKey", () => {
    const res = CreateTransactionSchema.safeParse({
      title: "Coffee",
      amount: "120.00",
      type: "EXPENSE",
      categoryId: "cmwqv5ule0000v2rkllj2mbmi",
      paymentMethod: "UPI",
      occurredAt: "2026-12-04T09:00:00.000Z",
      idempotencyKey: "not-a-uuid",
    });
    expect(res.success).toBe(false);
  });

  it("parses transaction list filters with defaults", () => {
    const res = TransactionFiltersSchema.safeParse({
      type: "INCOME",
      page: "2",
      limit: "25",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.page).toBe(2);
      expect(res.data.limit).toBe(25);
    }
  });

  it("validates category create and update schemas", () => {
    expect(
      CreateCategorySchema.safeParse({ name: "Freelance", type: "INCOME" })
        .success
    ).toBe(true);
    expect(
      CreateCategorySchema.safeParse({ name: "", type: "INCOME" }).success
    ).toBe(false);
    expect(
      UpdateCategorySchema.safeParse({ isArchived: true }).success
    ).toBe(true);
  });
});
