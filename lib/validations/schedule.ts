import { z } from "zod";

// ============================================================
// CREATE SCHEDULE ITEM
// ============================================================

export const CreateScheduleItemSchema = z
  .object({
    title: z
      .string()
      .min(1, "Title is required")
      .max(200, "Title must be at most 200 characters")
      .trim(),
    description: z
      .string()
      .max(1000, "Description must be at most 1000 characters")
      .trim()
      .optional()
      .nullable(),
    /// ISO 8601 datetime string for start time
    startTime: z.string().datetime({ message: "Invalid start time" }),
    /// ISO 8601 datetime string for end time — must be after startTime
    endTime: z.string().datetime({ message: "Invalid end time" }).optional().nullable(),
    /// ISO 8601 date string (YYYY-MM-DD) — the local calendar date
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  })
  .refine(
    (data) => {
      if (!data.endTime) return true;
      return new Date(data.endTime) > new Date(data.startTime);
    },
    {
      message: "End time must be after start time",
      path: ["endTime"],
    }
  );

export type CreateScheduleItemInput = z.infer<typeof CreateScheduleItemSchema>;

// ============================================================
// UPDATE SCHEDULE ITEM
// ============================================================

export const UpdateScheduleItemSchema = z
  .object({
    title: z
      .string()
      .min(1, "Title is required")
      .max(200)
      .trim()
      .optional(),
    description: z.string().max(1000).trim().nullable().optional(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().nullable().optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
      .optional(),
    isCompleted: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (!data.endTime || !data.startTime) return true;
      return new Date(data.endTime) > new Date(data.startTime);
    },
    {
      message: "End time must be after start time",
      path: ["endTime"],
    }
  );

export type UpdateScheduleItemInput = z.infer<typeof UpdateScheduleItemSchema>;
