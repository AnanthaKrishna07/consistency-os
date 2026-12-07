import { z } from "zod";

const TransactionTypeEnum = z.enum(["INCOME", "EXPENSE"], {
  errorMap: () => ({ message: "Type must be INCOME or EXPENSE" }),
});

const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Colour must be a valid hex code")
  .optional()
  .nullable();

const IconSchema = z
  .string()
  .max(50, "Icon name must be at most 50 characters")
  .optional()
  .nullable();

export const CreateCategorySchema = z.object({
  name: z
    .string()
    .min(1, "Category name is required")
    .max(60, "Category name must be at most 60 characters")
    .trim(),
  type: TransactionTypeEnum,
  icon: IconSchema,
  color: HexColorSchema,
});

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z.object({
  name: z
    .string()
    .min(1, "Category name is required")
    .max(60, "Category name must be at most 60 characters")
    .trim()
    .optional(),
  icon: IconSchema,
  color: HexColorSchema,
  isArchived: z.boolean().optional(),
});

export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;
