import { z } from "zod";

const TransactionTypeEnum = z.enum(["INCOME", "EXPENSE"], {
  errorMap: () => ({ message: "Type must be INCOME or EXPENSE" }),
});

export const CreateCategorySchema = z.object({
  name: z
    .string()
    .min(1, "Category name is required")
    .max(60, "Category name must be at most 60 characters")
    .trim(),
  type: TransactionTypeEnum,
});

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z
    .string()
    .min(1, "Category name is required")
    .max(60, "Category name must be at most 60 characters")
    .trim()
    .optional(),
  isArchived: z.boolean().optional(),
});

export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;
