import { z } from "zod";

const GoalTypeEnum = z.enum(["WEEKLY", "PERSONAL", "LONGTERM"], {
  errorMap: () => ({ message: "Goal type must be WEEKLY, PERSONAL, or LONGTERM" }),
});

const GoalStatusEnum = z.enum(["IN_PROGRESS", "COMPLETED", "ABANDONED"], {
  errorMap: () => ({
    message: "Status must be IN_PROGRESS, COMPLETED, or ABANDONED",
  }),
});

// ============================================================
// CREATE GOAL
// ============================================================

export const CreateGoalSchema = z.object({
  title: z
    .string()
    .min(1, "Goal title is required")
    .max(200, "Title must be at most 200 characters")
    .trim(),
  description: z
    .string()
    .max(2000, "Description must be at most 2000 characters")
    .trim()
    .optional()
    .nullable(),
  type: GoalTypeEnum,
  dueDate: z
    .string()
    .datetime({ message: "Invalid due date" })
    .optional()
    .nullable(),
  /// Habit IDs to link to this goal
  habitIds: z.array(z.string().cuid()).optional().default([]),
});

export type CreateGoalInput = z.infer<typeof CreateGoalSchema>;

// ============================================================
// UPDATE GOAL
// ============================================================

export const UpdateGoalSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).trim().nullable().optional(),
  type: GoalTypeEnum.optional(),
  status: GoalStatusEnum.optional(),
  dueDate: z.string().datetime().nullable().optional(),
  habitIds: z.array(z.string().cuid()).optional(),
});

export type UpdateGoalInput = z.infer<typeof UpdateGoalSchema>;

// ============================================================
// ATTACH / DETACH HABIT
// ============================================================

export const GoalHabitSchema = z.object({
  habitId: z.string().cuid("Invalid habit ID"),
});

export type GoalHabitInput = z.infer<typeof GoalHabitSchema>;
