import { z } from "zod";

// ============================================================
// UPDATE USER SETTINGS
// ============================================================

export const UpdateSettingsSchema = z.object({
  moneyTrackerEnabled: z.boolean().optional(),
  currency: z
    .string()
    .length(3, "Currency must be a 3-letter ISO 4217 code, e.g. INR")
    .toUpperCase()
    .optional(),
  timezone: z
    .string()
    .min(1, "Timezone is required")
    .max(100, "Timezone must be at most 100 characters")
    .optional(),
  budgetWarningThreshold: z
    .number()
    .int()
    .min(0, "Threshold must be at least 0")
    .max(100, "Threshold must be at most 100")
    .optional(),
  /// JSON object: { [widgetKey]: boolean }
  dashboardFinanceWidgets: z.record(z.string(), z.boolean()).optional(),
});

export type UpdateSettingsInput = z.infer<typeof UpdateSettingsSchema>;

// ============================================================
// UPDATE PROFILE
// ============================================================

export const UpdateProfileSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters")
    .trim()
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
