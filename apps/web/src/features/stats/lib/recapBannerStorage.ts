import type { SeasonRecapKey } from "@/features/stats/lib/seasonalRecap";

const STORAGE_KEY_PREFIX = "booklog:recapBannerDismissed:v1:";

function buildStorageKey(seasonKey: SeasonRecapKey): string {
  return `${STORAGE_KEY_PREFIX}${seasonKey}`;
}

export function isRecapBannerDismissed(seasonKey: SeasonRecapKey): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(buildStorageKey(seasonKey)) === "1";
  } catch {
    return false;
  }
}

export function dismissRecapBanner(seasonKey: SeasonRecapKey): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(buildStorageKey(seasonKey), "1");
  } catch {
    // Ignore storage errors (private mode / quota exceeded)
  }
}
