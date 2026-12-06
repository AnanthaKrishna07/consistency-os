import { z } from "zod";

// ============================================================
// HABIT SCHEDULE (day of week) & REMINDER
// ============================================================

const DayOfWeekSchema = z
  .number()
  .int()
  .min(-1, "Day of week must be -1 (daily) or 0–6")
  .max(6, "Day of week must be -1 (daily) or 0–6");

const ReminderTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Reminder time must be HH:mm (24-hour)");

// ============================================================
// CREATE HABIT
// ============================================================

export const CreateHabitSchema = z.object({
  name: z
    .string()
    .min(1, "Habit name is required")
    .max(100, "Habit name must be at most 100 characters")
    .trim(),
  description: z
    .string()
    .max(500, "Description must be at most 500 characters")
    .trim()
    .optional()
    .nullable(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code, e.g. #34D399")
    .optional()
    .nullable(),
  icon: z
    .string()
    .max(50, "Icon name must be at most 50 characters")
    .optional()
    .nullable(),
  /// Array of day-of-week values. Use [-1] for daily habits.
  scheduleDays: z
    .array(DayOfWeekSchema)
    .min(1, "At least one schedule day is required")
    .max(8, "Cannot schedule more than 8 days"),
  reminderEnabled: z.boolean().optional(),
  reminderTime: ReminderTimeSchema.optional().nullable(),
});

export type CreateHabitInput = z.infer<typeof CreateHabitSchema>;

// ============================================================
// UPDATE HABIT
// ============================================================

export const UpdateHabitSchema = z.object({
  name: z
    .string()
    .min(1, "Habit name is required")
    .max(100, "Habit name must be at most 100 characters")
    .trim()
    .optional(),
  description: z
    .string()
    .max(500, "Description must be at most 500 characters")
    .trim()
    .nullable()
    .optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code")
    .nullable()
    .optional(),
  icon: z.string().max(50).nullable().optional(),
  scheduleDays: z
    .array(DayOfWeekSchema)
    .min(1, "At least one schedule day is required")
    .max(8)
    .optional(),
  isActive: z.boolean().optional(),
  isPaused: z.boolean().optional(),
  reminderEnabled: z.boolean().optional(),
  reminderTime: ReminderTimeSchema.nullable().optional(),
});

export type UpdateHabitInput = z.infer<typeof UpdateHabitSchema>;

// ============================================================
// COMPLETE / UNCOMPLETE HABIT
// ============================================================

export const CompleteHabitSchema = z.object({
  /// ISO 8601 date string — the local date in the user's timezone
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  note: z
    .string()
    .max(500, "Note must be at most 500 characters")
    .trim()
    .optional()
    .nullable(),
});

export type CompleteHabitInput = z.infer<typeof CompleteHabitSchema>;

export const UncompleteHabitSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
});

export type UncompleteHabitInput = z.infer<typeof UncompleteHabitSchema>;
