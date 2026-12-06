/**
 * Curated 12-colour palette and contrast utilities for Exacta Habit cards.
 * Every habit card renders the user's exact saved HEX colour across the entire
 * card background while choosing readable foreground/surface tokens.
 */

export interface HabitColorOption {
  name: string;
  hex: string;
}

export const HABIT_COLOR_PALETTE: readonly HabitColorOption[] = [
  { name: "Emerald", hex: "#34D399" },
  { name: "Ocean Blue", hex: "#38BDF8" },
  { name: "Violet", hex: "#A78BFA" },
  { name: "Sunset Orange", hex: "#FB923C" },
  { name: "Rose Pink", hex: "#F472B6" },
  { name: "Golden", hex: "#FBBF24" },
  { name: "Coral", hex: "#FB7185" },
  { name: "Teal", hex: "#2DD4BF" },
  { name: "Indigo", hex: "#818CF8" },
  { name: "Lime", hex: "#A3E635" },
  { name: "Red", hex: "#F87171" },
  { name: "Slate", hex: "#94A3B8" },
] as const;

export const DEFAULT_HABIT_COLOR = HABIT_COLOR_PALETTE[0].hex;

export interface HabitCardTheme {
  background: string;
  isLightSurface: boolean;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  weekdayPendingBg: string;
  weekdayRestBg: string;
  weekdayFutureBorder: string;
  checkboxDoneBg: string;
  checkboxDoneIcon: string;
  checkboxIdleBorder: string;
  checkboxIdleBg: string;
  todayRing: string;
  menuHoverBg: string;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const normalized = hex.trim().replace(/^#/, "");
  if (!/^[0-9A-Fa-f]{6}$/.test(normalized)) return null;
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * Compute WCAG relative luminance in [0, 1].
 */
export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const [r, g, b] = rgb.map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Return high-contrast UI tokens for a full-colour habit card without altering
 * the user's selected HEX background colour.
 */
export function getHabitCardTheme(color: string | null | undefined): HabitCardTheme {
  const background = color && parseHexRgb(color) ? color : DEFAULT_HABIT_COLOR;
  const luminance = getRelativeLuminance(background);
  const isLightSurface = luminance > 0.22;

  if (isLightSurface) {
    return {
      background,
      isLightSurface: true,
      textPrimary: "#090D12",
      textSecondary: "rgba(9, 13, 18, 0.78)",
      textMuted: "rgba(9, 13, 18, 0.62)",
      border: "rgba(9, 13, 18, 0.14)",
      badgeBg: "rgba(9, 13, 18, 0.12)",
      badgeText: "#090D12",
      weekdayPendingBg: "rgba(9, 13, 18, 0.16)",
      weekdayRestBg: "rgba(9, 13, 18, 0.07)",
      weekdayFutureBorder: "rgba(9, 13, 18, 0.22)",
      checkboxDoneBg: "#090D12",
      checkboxDoneIcon: "#FFFFFF",
      checkboxIdleBorder: "rgba(9, 13, 18, 0.45)",
      checkboxIdleBg: "rgba(9, 13, 18, 0.08)",
      todayRing: "rgba(9, 13, 18, 0.75)",
      menuHoverBg: "rgba(9, 13, 18, 0.12)",
    };
  }

  return {
    background,
    isLightSurface: false,
    textPrimary: "#FFFFFF",
    textSecondary: "rgba(255, 255, 255, 0.84)",
    textMuted: "rgba(255, 255, 255, 0.68)",
    border: "rgba(255, 255, 255, 0.18)",
    badgeBg: "rgba(0, 0, 0, 0.24)",
    badgeText: "#FFFFFF",
    weekdayPendingBg: "rgba(0, 0, 0, 0.28)",
    weekdayRestBg: "rgba(0, 0, 0, 0.14)",
    weekdayFutureBorder: "rgba(255, 255, 255, 0.28)",
    checkboxDoneBg: "#FFFFFF",
    checkboxDoneIcon: "#090D12",
    checkboxIdleBorder: "rgba(255, 255, 255, 0.55)",
    checkboxIdleBg: "rgba(0, 0, 0, 0.18)",
    todayRing: "rgba(255, 255, 255, 0.9)",
    menuHoverBg: "rgba(0, 0, 0, 0.22)",
  };
}
