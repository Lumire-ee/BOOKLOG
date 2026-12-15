import { useState } from "react";
import { BookOpen, ChartColumn, Search, Sparkles } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useIsLibraryEditMode } from "@/features/home/lib/libraryEditModeStore";
import { isMobileBottomNavRoute } from "@/features/home/lib/mobileBottomNav";
import { preloadTabRoute } from "@/shared/lib/routePreloaders";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/home", label: "홈", icon: BookOpen, end: true },
  { to: "/discover", label: "추천", icon: Sparkles, end: false },
  { to: "/stats", label: "통계", icon: ChartColumn, end: false },
] as const;

function triggerSubtleHaptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(8);
    } catch {
      // ignore unsupported or blocked vibration
    }
  }
}

/**
 * 모바일(< 640px) 메인 3탭(/home, /discover, /stats) 전용 플로팅 하단 도크 (시안 C + 시안 1 인터랙션).
 * - App 루트에 단일 마운트되고, 클릭 시 낙관적 인덱스(optimisticTarget)로
 *   알약 슬라이딩과 아이콘 바운스를 같은 프레임(0ms)에 동시 시작합니다.
 */
export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const isLibraryEditMode = useIsLibraryEditMode();
  const [optimisticTarget, setOptimisticTarget] = useState<{
    index: number;
    fromPathname: string;
  } | null>(null);
  const [bouncedIndex, setBouncedIndex] = useState<number | null>(null);
  const [searchPopped, setSearchPopped] = useState(false);

  if (!isMobileBottomNavRoute(pathname)) {
    return null;
  }

  const isHiddenByEditMode = isLibraryEditMode && pathname === "/home";

  const routeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) =>
      item.end ? pathname === item.to : pathname.startsWith(item.to),
    ),
  );

  // 아직 새 pathname으로 전환되기 전(lazy 청크 로드 중)에는 클릭한 목표 인덱스를 즉시 반영
  const activeIndex =
    optimisticTarget && optimisticTarget.fromPathname === pathname
      ? optimisticTarget.index
      : routeIndex;

  return (
    <div
      data-slot="mobile-bottom-nav"
      aria-hidden={isHiddenByEditMode || undefined}
      inert={isHiddenByEditMode ? true : undefined}
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:hidden",
        isHiddenByEditMode && "translate-y-24 opacity-0",
      )}
    >
      <div
        className={cn(
          "mx-auto flex w-full max-w-md items-center gap-2.5",
          isHiddenByEditMode && "pointer-events-none",
        )}
      >
        <nav
          aria-label="모바일 하단 메뉴"
          className={cn(
            "border-border-default bg-bg-elevated/90 elevation-float relative grid flex-1 grid-cols-3 gap-1 overflow-hidden rounded-full border p-1.5 backdrop-blur-xl",
            isHiddenByEditMode ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          {/* 슬라이딩 스프링 인디케이터 */}
          <span
            aria-hidden="true"
            className="bg-accent-indigo/15 pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem-0.5rem)/3)] rounded-full transition-transform duration-350 ease-[cubic-bezier(0.34,1.4,0.64,1)] will-change-transform motion-reduce:transition-none"
            style={{
              transform: `translate3d(calc(${activeIndex * 100}% + ${activeIndex * 4}px), 0, 0)`,
            }}
          />

          {NAV_ITEMS.map(({ to, label, icon: Icon, end }, index) => {
            const isActiveVisual = activeIndex === index;
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                onPointerDown={() => preloadTabRoute(to)}
                onClick={() => {
                  triggerSubtleHaptic();
                  if (index !== activeIndex) {
                    setOptimisticTarget({ index, fromPathname: pathname });
                  }
                  setBouncedIndex(index);
                }}
                className={cn(
                  "focus-visible:ring-ring/50 relative z-10 flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-colors duration-200 outline-none focus-visible:ring-2",
                  isActiveVisual
                    ? "text-accent-indigo-text"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                <Icon
                  aria-hidden="true"
                  onAnimationEnd={() => {
                    if (bouncedIndex === index) setBouncedIndex(null);
                  }}
                  className={cn(
                    "size-[19px]",
                    bouncedIndex === index &&
                      "animate-[dock-spring-bounce_380ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none",
                  )}
                />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        <Link
          to="/search"
          aria-label="도서 검색"
          tabIndex={isHiddenByEditMode ? -1 : undefined}
          onPointerDown={() => preloadTabRoute("/search")}
          onClick={() => {
            triggerSubtleHaptic();
            setSearchPopped(true);
          }}
          className={cn(
            "bg-accent-indigo elevation-float focus-visible:ring-ring/50 flex size-14 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] outline-none focus-visible:ring-2 active:scale-88",
            isHiddenByEditMode ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          <Search
            aria-hidden="true"
            strokeWidth={2.3}
            onAnimationEnd={() => setSearchPopped(false)}
            className={cn(
              "size-5",
              searchPopped &&
                "animate-[dock-search-wiggle_400ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none",
            )}
          />
        </Link>
      </div>
    </div>
  );
}
