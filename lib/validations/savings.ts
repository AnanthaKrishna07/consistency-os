import { z } from "zod";
import { PositiveAmountSchema } from "./transaction";

// ============================================================
// CREATE SAVINGS GOAL
// ============================================================

export const CreateSavingsGoalSchema = z.object({
  name: z
    .string()
    .min(1, "Goal name is required")
    .max(200, "Name must be at most 200 characters")
    .trim(),
  targetAmount: PositiveAmountSchema,
  targetDate: z
    .string()
    .datetime({ message: "Invalid target date" })
    .optional()
    .nullable(),
  description: z
    .string()
    .max(1000, "Description must be at most 1000 characters")
    .trim()
    .optional()
    .nullable(),
});

export type CreateSavingsGoalInput = z.infer<typeof CreateSavingsGoalSchema>;

// ============================================================
// UPDATE SAVINGS GOAL
// ============================================================

export const UpdateSavingsGoalSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  targetAmount: PositiveAmountSchema.optional(),
  targetDate: z.string().datetime().nullable().optional(),
  description: z.string().max(1000).trim().nullable().optional(),
  isCompleted: z.boolean().optional(),
});

export type UpdateSavingsGoalInput = z.infer<typeof UpdateSavingsGoalSchema>;

// ============================================================
// ADD CONTRIBUTION / WITHDRAWAL
// ============================================================

const ContributionTypeEnum = z.enum(["CONTRIBUTION", "WITHDRAWAL"], {
  errorMap: () => ({ message: "Type must be CONTRIBUTION or WITHDRAWAL" }),
});

export const AddContributionSchema = z.object({
  type: ContributionTypeEnum,
  amount: PositiveAmountSchema,
  /// ISO 8601 datetime string
  date: z.string().datetime({ message: "Invalid contribution date" }),
  note: z
    .string()
    .max(500, "Note must be at most 500 characters")
    .trim()
    .optional()
    .nullable(),
});

export type AddContributionInput = z.infer<typeof AddContributionSchema>;
