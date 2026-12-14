import type { PassportVisaId } from "./passport";

const STORAGE_KEY_PREFIX = "booklog:passport-equipped-title:v1:";

const VALID_VISA_IDS: ReadonlySet<string> = new Set<PassportVisaId>([
  "total_books",
  "mileage",
  "long_haul",
  "express",
  "monthly_streak",
  "best_month",
  "careful_log",
  "horizon",
]);

function storageKey(userId: string | null): string {
  return `${STORAGE_KEY_PREFIX}${userId ?? "guest"}`;
}

export function getEquippedVisaTitleId(
  userId: string | null,
): PassportVisaId | null {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (raw && VALID_VISA_IDS.has(raw)) return raw as PassportVisaId;
    return null;
  } catch {
    return null;
  }
}

export function setEquippedVisaTitleId(
  userId: string | null,
  visaId: PassportVisaId | null,
): void {
  try {
    if (visaId === null) {
      window.localStorage.removeItem(storageKey(userId));
    } else {
      window.localStorage.setItem(storageKey(userId), visaId);
    }
  } catch {
    // storage unavailable: ignore
  }
}
