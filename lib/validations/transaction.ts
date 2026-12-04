import { z } from "zod";

// ============================================================
// SHARED AMOUNT SCHEMA
// Financial amounts must be positive with at most 2 decimal places.
// Received as string from client to avoid float precision issues.
// ============================================================

export const PositiveAmountSchema = z
  .string()
  .min(1, "Amount is required")
  .regex(
    /^\d+(\.\d{1,2})?$/,
    "Amount must be a positive number with at most 2 decimal places"
  )
  .refine(
    (val) => parseFloat(val) > 0,
    "Amount must be greater than zero"
  );

// ============================================================
// ENUMS
// ============================================================

const TransactionTypeEnum = z.enum(["INCOME", "EXPENSE"], {
  errorMap: () => ({ message: "Type must be INCOME or EXPENSE" }),
});

const PaymentMethodEnum = z.enum(
  ["CASH", "UPI", "BANK_TRANSFER", "DEBIT_CARD", "CREDIT_CARD", "OTHER"],
  { errorMap: () => ({ message: "Invalid payment method" }) }
);

// ============================================================
// CREATE TRANSACTION
// ============================================================

export const CreateTransactionSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title must be at most 200 characters")
    .trim(),
  /// String representation of amount to avoid float precision loss
  amount: PositiveAmountSchema,
  type: TransactionTypeEnum,
  categoryId: z.string().cuid("Invalid category ID"),
  paymentMethod: PaymentMethodEnum,
  /// ISO 8601 datetime string — when the transaction occurred
  occurredAt: z.string().datetime({ message: "Invalid transaction date" }),
  description: z
    .string()
    .max(1000, "Description must be at most 1000 characters")
    .trim()
    .optional()
    .nullable(),
  notes: z
    .string()
    .max(2000, "Notes must be at most 2000 characters")
    .trim()
    .optional()
    .nullable(),
  /// Client-generated UUID v4 for idempotency — required to prevent duplicate submissions
  idempotencyKey: z
    .string()
    .uuid("Idempotency key must be a valid UUID")
    .min(1, "Idempotency key is required"),
});

export type CreateTransactionInput = z.infer<typeof CreateTransactionSchema>;

// ============================================================
// UPDATE TRANSACTION
// All fields optional — only provided fields are updated
// ============================================================

export const UpdateTransactionSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  amount: PositiveAmountSchema.optional(),
  type: TransactionTypeEnum.optional(),
  categoryId: z.string().cuid().optional(),
  paymentMethod: PaymentMethodEnum.optional(),
  occurredAt: z.string().datetime().optional(),
  description: z.string().max(1000).trim().nullable().optional(),
  notes: z.string().max(2000).trim().nullable().optional(),
});

export type UpdateTransactionInput = z.infer<typeof UpdateTransactionSchema>;

// ============================================================
// TRANSACTION FILTERS (for list endpoint)
// ============================================================

export const TransactionFiltersSchema = z.object({
  type: TransactionTypeEnum.optional(),
  categoryId: z.string().cuid().optional(),
  paymentMethod: PaymentMethodEnum.optional(),
  /// ISO 8601 date string
  fromDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "fromDate must be YYYY-MM-DD")
    .optional(),
  toDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "toDate must be YYYY-MM-DD")
    .optional(),
  minAmount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "minAmount must be a valid decimal")
    .optional(),
  maxAmount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "maxAmount must be a valid decimal")
    .optional(),
  search: z.string().max(100).trim().optional(),
  page: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1))
    .optional()
    .default("1"),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .optional()
    .default("20"),
});

export type TransactionFiltersInput = z.infer<typeof TransactionFiltersSchema>;
