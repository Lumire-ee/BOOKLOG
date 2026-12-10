import { useSyncExternalStore } from "react";

let isLibraryEditMode = false;
const listeners = new Set<() => void>();

export function setLibraryEditMode(next: boolean) {
  if (isLibraryEditMode === next) return;
  isLibraryEditMode = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return isLibraryEditMode;
}

export function useIsLibraryEditMode() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
