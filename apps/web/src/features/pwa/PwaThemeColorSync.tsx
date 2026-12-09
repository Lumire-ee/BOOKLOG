import { useEffect } from "react";
import { useTheme } from "next-themes";

const LIGHT_THEME_COLOR = "#f7f4ed";
const DARK_THEME_COLOR = "#1a1917";

/**
 * 라이트/다크 테마 전환 시 iOS/Android PWA 상단 상태바 색상(meta[name="theme-color"])을
 * 실시간으로 동기화합니다.
 */
export default function PwaThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (typeof document === "undefined") return;
    const targetColor =
      resolvedTheme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;

    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"][data-dynamic="true"]',
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.dataset.dynamic = "true";
      document.head.appendChild(meta);
    }
    meta.content = targetColor;
  }, [resolvedTheme]);

  return null;
}
