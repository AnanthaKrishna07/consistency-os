import { z } from "zod";

// ============================================================
// CREATE JOURNAL ENTRY
// ============================================================

export const CreateJournalEntrySchema = z.object({
  content: z
    .string()
    .min(1, "Journal entry content is required")
    .max(50000, "Content must be at most 50,000 characters"),
  mood: z
    .string()
    .max(50, "Mood must be at most 50 characters")
    .trim()
    .optional()
    .nullable(),
  /// ISO 8601 date string (YYYY-MM-DD) — the local calendar date for this entry
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
});

export type CreateJournalEntryInput = z.infer<typeof CreateJournalEntrySchema>;

// ============================================================
// UPDATE JOURNAL ENTRY
// ============================================================

export const UpdateJournalEntrySchema = z.object({
  content: z
    .string()
    .min(1, "Journal entry content is required")
    .max(50000)
    .optional(),
  mood: z.string().max(50).trim().nullable().optional(),
});

export type UpdateJournalEntryInput = z.infer<typeof UpdateJournalEntrySchema>;
