import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyListeners();
  });
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const matchMediaStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone,
  );
  return matchMediaStandalone || iosStandalone;
}

function detectIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  return isIos;
}

export function usePwaInstall() {
  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [hasNativePrompt, setHasNativePrompt] = useState(
    Boolean(deferredInstallPrompt),
  );
  const isIos = detectIosSafari();

  useEffect(() => {
    const sync = () => {
      setHasNativePrompt(Boolean(deferredInstallPrompt));
      setIsStandalone(detectStandalone());
    };
    listeners.add(sync);

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    mediaQuery?.addEventListener?.("change", sync);

    return () => {
      listeners.delete(sync);
      mediaQuery?.removeEventListener?.("change", sync);
    };
  }, []);

  const canShowInstallAction = !isStandalone && (hasNativePrompt || isIos);

  const triggerInstall = useCallback(async (): Promise<
    "accepted" | "dismissed" | "ios-guide" | "unavailable"
  > => {
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      notifyListeners();
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      return outcome;
    }

    if (isIos) {
      return "ios-guide";
    }

    return "unavailable";
  }, [isIos]);

  return {
    isStandalone,
    isIos,
    canShowInstallAction,
    triggerInstall,
  };
}
