import type { BookStatus } from "@/src/types/db";

export interface ThemeColors {
  // Surface & Background (Lovable Warm Cream / Warm Charcoal)
  bgBase: string;
  bgSurface: string;
  bgElevated: string;
  bgInverse: string;
  bgSurfaceSubtitle: string;
  bgSurfaceHover: string;
  bgSurfaceActive: string;
  bgOverlay: string;

  // Text
  textPrimary: string;
  textBody: string;
  textSecondary: string;
  textTertiary: string;
  textDisabled: string;
  textInverse: string;

  // Border & Action & Status
  borderDefault: string;
  borderHover: string;
  borderInput: string;
  borderInteractive: string;
  actionPrimary: string;
  actionPrimaryHover: string;
  statusDanger: string;
  statusSuccess: string;

  // Immutable Brand & Accent Tokens (절대 변경 금지)
  accentIndigo: string;
  accentRed: string;
  accentBlue: string;
  accentOrange: string;
  accentYellow: string;
  accentGreen: string;

  // OAuth Brand Buttons
  brandGoogleBg: string;
  brandGoogleText: string;
  brandGoogleBorder: string;
  brandKakaoBg: string;
  brandKakaoText: string;
  brandAppleBg: string;
  brandAppleText: string;

  // Book Status Badges (4종 불변 계약)
  badge: Record<BookStatus, { bg: string; text: string; border: string }>;
}

export const LIGHT_COLORS: ThemeColors = {
  bgBase: "#f7f4ed",
  bgSurface: "#fcfbf8",
  bgElevated: "#fcfbf8",
  bgInverse: "#1c1c1c",
  bgSurfaceSubtitle: "#e8e5dd",
  bgSurfaceHover: "rgba(28, 28, 28, 0.04)",
  bgSurfaceActive: "rgba(28, 28, 28, 0.08)",
  bgOverlay: "rgba(28, 28, 28, 0.45)",

  textPrimary: "#1c1c1c",
  textBody: "rgba(28, 28, 28, 0.82)",
  textSecondary: "#5f5f5d",
  textTertiary: "rgba(28, 28, 28, 0.56)",
  textDisabled: "rgba(28, 28, 28, 0.25)",
  textInverse: "#fcfbf8",

  borderDefault: "#eceae4",
  borderHover: "#d6d3cb",
  borderInput: "#dcd9d0",
  borderInteractive: "rgba(28, 28, 28, 0.40)",
  actionPrimary: "#1c1c1c",
  actionPrimaryHover: "#2f2e2c",
  statusDanger: "#ff383c",
  statusSuccess: "#34c759",

  accentIndigo: "#8880EA",
  accentRed: "#EF4444",
  accentBlue: "#3B82F6",
  accentOrange: "#F97316",
  accentYellow: "#EAB308",
  accentGreen: "#22C55E",

  brandGoogleBg: "#ffffff",
  brandGoogleText: "#1f1f1f",
  brandGoogleBorder: "#dcd9d0",
  brandKakaoBg: "#FEE500",
  brandKakaoText: "#191919",
  brandAppleBg: "#000000",
  brandAppleText: "#ffffff",

  badge: {
    to_read: {
      bg: "rgba(136, 128, 234, 0.14)",
      text: "#5A52C7",
      border: "rgba(136, 128, 234, 0.28)",
    },
    reading: {
      bg: "rgba(59, 130, 246, 0.14)",
      text: "#1D4ED8",
      border: "rgba(59, 130, 246, 0.28)",
    },
    completed: {
      bg: "rgba(34, 197, 94, 0.14)",
      text: "#15803D",
      border: "rgba(34, 197, 94, 0.28)",
    },
    quit: {
      bg: "rgba(239, 68, 68, 0.12)",
      text: "#B91C1C",
      border: "rgba(239, 68, 68, 0.24)",
    },
  },
};

export const DARK_COLORS: ThemeColors = {
  bgBase: "#1a1917",
  bgSurface: "#22211f",
  bgElevated: "#2a2926",
  bgInverse: "#f2efe8",
  bgSurfaceSubtitle: "#3a3835",
  bgSurfaceHover: "rgba(247, 244, 237, 0.06)",
  bgSurfaceActive: "rgba(247, 244, 237, 0.10)",
  bgOverlay: "rgba(0, 0, 0, 0.60)",

  textPrimary: "#f2efe8",
  textBody: "rgba(242, 239, 232, 0.86)",
  textSecondary: "#a9a59d",
  textTertiary: "#85827b",
  textDisabled: "rgba(247, 244, 237, 0.25)",
  textInverse: "#1a1917",

  borderDefault: "#34322e",
  borderHover: "#4a4843",
  borderInput: "#46443f",
  borderInteractive: "rgba(247, 244, 237, 0.36)",
  actionPrimary: "#f2efe8",
  actionPrimaryHover: "#fcfbf8",
  statusDanger: "#ff7a7d",
  statusSuccess: "#35d158",

  accentIndigo: "#606AC0",
  accentRed: "#F87171",
  accentBlue: "#60A5FA",
  accentOrange: "#FB923C",
  accentYellow: "#FACC15",
  accentGreen: "#4ADE80",

  brandGoogleBg: "#2a2926",
  brandGoogleText: "#f2efe8",
  brandGoogleBorder: "#46443f",
  brandKakaoBg: "#FEE500",
  brandKakaoText: "#191919",
  brandAppleBg: "#ffffff",
  brandAppleText: "#000000",

  badge: {
    to_read: {
      bg: "rgba(136, 128, 234, 0.22)",
      text: "#C4BFFF",
      border: "rgba(136, 128, 234, 0.36)",
    },
    reading: {
      bg: "rgba(96, 165, 250, 0.20)",
      text: "#93C5FD",
      border: "rgba(96, 165, 250, 0.35)",
    },
    completed: {
      bg: "rgba(74, 222, 128, 0.18)",
      text: "#86EFAC",
      border: "rgba(74, 222, 128, 0.32)",
    },
    quit: {
      bg: "rgba(248, 113, 113, 0.18)",
      text: "#FCA5A5",
      border: "rgba(248, 113, 113, 0.32)",
    },
  },
};

export const RADIUS = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  xxl: 16,
  full: 9999,
} as const;

export const BOOK_STATUS_LABEL: Record<BookStatus, string> = {
  to_read: "읽을 예정",
  reading: "읽는 중",
  completed: "완독",
  quit: "중단",
};
