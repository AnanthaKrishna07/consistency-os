import { z } from "zod";
import { PositiveAmountSchema } from "./transaction";

const DateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .optional()
  .nullable();

// ============================================================
// CREATE BUDGET
// ============================================================

export const CreateBudgetSchema = z.object({
  /// YYYY-MM format, e.g. "2026-11"
  period: z
    .string()
    .regex(
      /^\d{4}-(0[1-9]|1[0-2])$/,
      "Period must be in YYYY-MM format, e.g. 2026-11"
    ),
  name: z
    .string()
    .max(80, "Budget name must be at most 80 characters")
    .trim()
    .optional()
    .nullable(),
  startDate: DateStrSchema,
  endDate: DateStrSchema,
  /// null = overall budget for the period
  categoryId: z.string().cuid("Invalid category ID").nullable().optional(),
  limitAmount: PositiveAmountSchema,
  /// Override the user's default warning threshold (0–100)
  warningThreshold: z
    .number()
    .int()
    .min(0, "Warning threshold must be at least 0")
    .max(100, "Warning threshold must be at most 100")
    .optional()
    .nullable(),
});

export type CreateBudgetInput = z.infer<typeof CreateBudgetSchema>;

// ============================================================
// UPDATE BUDGET
// ============================================================

export const UpdateBudgetSchema = z.object({
  name: z.string().max(80).trim().nullable().optional(),
  startDate: DateStrSchema,
  endDate: DateStrSchema,
  limitAmount: PositiveAmountSchema.optional(),
  warningThreshold: z.number().int().min(0).max(100).nullable().optional(),
});

export type UpdateBudgetInput = z.infer<typeof UpdateBudgetSchema>;
