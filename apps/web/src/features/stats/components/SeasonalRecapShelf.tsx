import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
  toHighResThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import type { PassportGenreKey } from "@/features/stats/lib/passport";
import type { SeasonalRecapBook } from "@/features/stats/lib/seasonalRecap";
import { cn } from "@/lib/utils";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";

type SeasonalRecapShelfProps = {
  books: SeasonalRecapBook[];
  seasonColor: string;
  onSelectBook: (book: SeasonalRecapBook) => void;
};

type SpinePalette = {
  bg: string;
  fg: string;
};

const SPINE_PALETTES: readonly SpinePalette[] = [
  { bg: "#3b4d3e", fg: "#f4f1ea" },
  { bg: "#2e465c", fg: "#f1f4f8" },
  { bg: "#7d4a32", fg: "#faf4ed" },
  { bg: "#4a4375", fg: "#f4f2fc" },
  { bg: "#3d3935", fg: "#f2eee6" },
  { bg: "#5d4352", fg: "#f9f1f5" },
];

const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const smoothstep = (x: number) => x * x * (3 - 2 * x);

function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return "날짜 미상";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return "날짜 미상";
  return `${match[1].slice(2)}.${match[2]}.${match[3]}`;
}

function formatStars(rating: number | null): string {
  if (!rating || rating < 1) return "별점 없음";
  const rounded = clamp(Math.round(rating), 1, 5);
  return "★".repeat(rounded) + "☆".repeat(5 - rounded);
}

function renderGenreGlyph(genreKey: PassportGenreKey) {
  switch (genreKey) {
    case "1":
      return (
        <>
          <circle cx="12" cy="12" r="7" />
          <path d="M12 8v4l3 2" />
        </>
      );
    case "3":
      return (
        <>
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="7" y1="20" x2="17" y2="20" />
          <line x1="5" y1="8" x2="19" y2="8" />
        </>
      );
    case "4":
      return (
        <>
          <ellipse
            cx="12"
            cy="12"
            rx="8"
            ry="3.5"
            transform="rotate(35 12 12)"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="8"
            ry="3.5"
            transform="rotate(-35 12 12)"
          />
        </>
      );
    case "5":
      return (
        <>
          <circle cx="12" cy="12" r="3.2" />
          <circle cx="12" cy="12" r="7" />
        </>
      );
    case "6":
      return (
        <>
          <path d="M9 17.5V6.5l9-2v11" />
          <circle cx="6.8" cy="17.5" r="2.2" />
          <circle cx="15.8" cy="15.5" r="2.2" />
        </>
      );
    case "9":
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <polygon points="15,9 13,13 9,15 11,11" />
        </>
      );
    default:
      return (
        <>
          <path d="M3 5.5A3.5 3.5 0 0 1 6.5 4H12v15a2.5 2.5 0 0 0-2.5-2.5H3V5.5Z" />
          <path d="M21 5.5A3.5 3.5 0 0 0 17.5 4H12v15a2.5 2.5 0 0 1 2.5-2.5H21V5.5Z" />
        </>
      );
  }
}

const hiresLookupCache = new Map<string, Promise<string | null>>();

function lookupHighResThumbByIsbn(isbn: string): Promise<string | null> {
  const normalized = isbn.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (!normalized) return Promise.resolve(null);

  const existing = hiresLookupCache.get(normalized);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const url = new URL("/api/thumb/hires", API_BASE_URL);
      url.searchParams.set("isbn", normalized);
      const res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { image?: unknown };
      return typeof data?.image === "string" && data.image.trim()
        ? data.image.trim()
        : null;
    } catch {
      return null;
    }
  })();

  hiresLookupCache.set(normalized, promise);
  return promise;
}

export function BookCoverArtwork({
  book,
  seasonColor,
  toneIndex,
  className,
  highRes = false,
  onLowResDetected,
}: {
  book: SeasonalRecapBook;
  seasonColor: string;
  toneIndex?: number;
  className?: string;
  highRes?: boolean;
  onLowResDetected?: (isLowRes: boolean) => void;
}) {
  const palette = getSpinePalette(toneIndex ?? book.spineToneIndex);
  const rawThumbnail = book.userBook.book.thumbnail;
  const isbn = book.userBook.book.isbn?.trim() ?? "";
  const sourceKey = `${book.userBook.id}::${rawThumbnail ?? ""}::${highRes ? "1" : "0"}`;

  const candidates = useMemo(() => {
    const list: string[] = [];
    if (highRes) {
      const hi = toHighResThumbnailSrc(rawThumbnail);
      if (hi) list.push(hi);
    }
    const direct = toDirectThumbnailSrc(rawThumbnail);
    if (direct && !list.includes(direct)) {
      list.push(direct);
    }
    return list;
  }, [highRes, rawThumbnail]);

  const [stepState, setStepState] = useState<{ key: string; index: number }>({
    key: sourceKey,
    index: 0,
  });
  const [hiresOverride, setHiresOverride] = useState<{
    key: string;
    url: string;
  } | null>(null);
  const [hiresFailedKey, setHiresFailedKey] = useState<string | null>(null);
  const attemptedHiresKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const activeIndex = stepState.key === sourceKey ? stepState.index : 0;
  const activeHiresUrl =
    hiresOverride?.key === sourceKey && hiresFailedKey !== sourceKey
      ? hiresOverride.url
      : null;
  const currentSrc = activeHiresUrl ?? candidates[activeIndex] ?? "";

  if (currentSrc) {
    return (
      <img
        key={currentSrc}
        src={currentSrc}
        alt=""
        draggable={false}
        loading="lazy"
        onLoad={(event) => {
          const img = event.currentTarget;
          if (img.naturalWidth >= 240) {
            onLowResDetected?.(false);
            return;
          }
          if (img.naturalWidth > 0 && img.naturalWidth < 240) {
            if (highRes && isbn && attemptedHiresKeyRef.current !== sourceKey) {
              attemptedHiresKeyRef.current = sourceKey;
              void lookupHighResThumbByIsbn(isbn).then((upgraded) => {
                if (!mountedRef.current) return;
                if (upgraded && upgraded !== currentSrc) {
                  setHiresOverride({ key: sourceKey, url: upgraded });
                } else {
                  onLowResDetected?.(true);
                }
              });
            } else {
              onLowResDetected?.(true);
            }
          }
        }}
        onError={(event) => {
          if (activeHiresUrl) {
            setHiresFailedKey(sourceKey);
            onLowResDetected?.(true);
            return;
          }
          if (activeIndex < candidates.length - 1) {
            setStepState({ key: sourceKey, index: activeIndex + 1 });
            return;
          }
          const retried = fallbackToProxiedThumbnail(
            event.currentTarget,
            rawThumbnail,
          );
          if (!retried) {
            setStepState({ key: sourceKey, index: candidates.length });
          }
        }}
        className={cn("h-full w-full object-cover", className)}
      />
    );
  }

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col justify-between overflow-hidden p-3 text-left select-none",
        className,
      )}
      style={{
        background: `linear-gradient(155deg, ${palette.bg} 0%, color-mix(in srgb, ${seasonColor} 68%, #1a1816) 100%)`,
        color: palette.fg,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-[2px] border border-white/15"
      />
      <span className="relative z-10 text-[10px] font-semibold tracking-wider uppercase opacity-90">
        {book.genreLabel}
      </span>
      <p className="relative z-10 line-clamp-3 text-sm leading-snug font-bold break-keep">
        {book.userBook.book.title}
      </p>
      <span className="relative z-10 truncate text-[11px] opacity-90">
        {book.userBook.book.author || "저자 미상"}
      </span>
    </div>
  );
}

function getSpinePalette(toneIndex: number): SpinePalette {
  const safeIndex =
    ((Math.floor(toneIndex) % SPINE_PALETTES.length) + SPINE_PALETTES.length) %
    SPINE_PALETTES.length;
  return SPINE_PALETTES[safeIndex];
}

export default function SeasonalRecapShelf({
  books,
  seasonColor,
  onSelectBook,
}: SeasonalRecapShelfProps) {
  const initialIndex = useMemo(
    () =>
      books.length <= 2
        ? 0
        : Math.min(Math.floor(books.length / 2), Math.max(0, books.length - 1)),
    [books.length],
  );

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverFaceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverShadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wheelSnapTimerRef = useRef<number | null>(null);
  const lastDragEndAtRef = useRef(0);

  const stateRef = useRef({
    s: initialIndex,
    T: initialIndex,
    hoverIdx: -1,
    mx: -999,
    my: -999,
    tiltX: 0,
    tiltY: 0,
    dragging: false,
    dragStart: null as { x: number; y: number; T0: number } | null,
    rafId: null as number | null,
    lastTime: 0,
    lifts: books.map(() => 0),
    bookH: 232,
    cvW: 154,
    gap: 8,
    reduceMotion: false,
  });

  const measureShelf = useCallback(() => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    if (!viewport || !stage) return;
    const width = viewport.getBoundingClientRect().width || 800;
    const isCompact = width < 520;
    const bookH = isCompact ? 186 : 232;
    const cvW = Math.round((bookH * 0.66) / 2) * 2;
    const gap = isCompact ? 6 : 8;

    stateRef.current.bookH = bookH;
    stateRef.current.cvW = cvW;
    stateRef.current.gap = gap;

    stage.style.setProperty("--book-h", `${bookH}px`);
    stage.style.setProperty("--cv-w", `${cvW}px`);
  }, []);

  const layoutShelf = useCallback(
    (dt: number, isSettled = false) => {
      const st = stateRef.current;
      const n = books.length;
      if (n === 0) return false;

      let anyAnimating = false;
      const openFactors = new Array<number>(n);
      const effWidths = new Array<number>(n);

      for (let i = 0; i < n; i++) {
        const r = i - st.s;
        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
        openFactors[i] = o;
        const ws = books[i].spineWidthPx;
        effWidths[i] = ws + o * (st.cvW - ws + 1.4 * st.gap);
      }

      const centers = new Array<number>(n);
      centers[0] = 0;
      for (let i = 1; i < n; i++) {
        centers[i] =
          centers[i - 1] + (effWidths[i - 1] + effWidths[i]) / 2 + st.gap;
      }

      const clampedS = clamp(st.s, 0, n - 1);
      const lo = Math.floor(clampedS);
      const hi = Math.min(n - 1, lo + 1);
      const frac = clampedS - lo;
      const camX = centers[lo] + (centers[hi] - centers[lo]) * frac;

      for (let i = 0; i < n; i++) {
        const el = nodeRefs.current[i];
        if (!el) continue;

        const r = i - st.s;
        if (Math.abs(r) > 4.6) {
          el.style.visibility = "hidden";
          el.style.willChange = "auto";
          continue;
        }
        el.style.visibility = "visible";
        el.style.willChange = isSettled ? "auto" : "transform";

        const targetLift = st.hoverIdx === i && Math.abs(r) > 0.5 ? 1 : 0;
        const liftStep = st.reduceMotion ? 1 : 1 - Math.exp(-14 * dt);
        const prevLift = st.lifts[i] ?? 0;
        let nextLift = prevLift + (targetLift - prevLift) * liftStep;
        if (Math.abs(targetLift - nextLift) > 0.005) {
          anyAnimating = true;
        } else {
          nextLift = targetLift;
        }
        st.lifts[i] = nextLift;

        const o = openFactors[i];
        const rawX = centers[i] - camX;
        const ry = -90 * o + st.tiltY * o;
        const rx = st.tiltX * o;
        const rawRz = -3.2 * Math.sin(Math.PI * o);
        const rz = Math.abs(rawRz) < 0.005 ? 0 : rawRz;
        const rawTz = o * 0.18 * st.bookH;
        const rawTy = -o * 0.02 * st.bookH - nextLift * 0.05 * st.bookH;

        const xStr = isSettled ? String(Math.round(rawX)) : rawX.toFixed(2);
        const tyStr = isSettled ? String(Math.round(rawTy)) : rawTy.toFixed(2);
        const tzStr = isSettled ? String(Math.round(rawTz)) : rawTz.toFixed(2);
        const rzStr = rz === 0 ? "0" : rz.toFixed(2);
        const rxStr = Math.abs(rx) < 0.005 ? "0" : rx.toFixed(2);
        const ryStr = Math.abs(ry) < 0.005 ? "0" : ry.toFixed(2);

        el.style.transform = `translate3d(${xStr}px, ${tyStr}px, ${tzStr}px) rotateZ(${rzStr}deg) rotateX(${rxStr}deg) rotateY(${ryStr}deg)`;
        el.style.zIndex = String(Math.round(100 - Math.abs(r) * 5));

        const spShade = spineShadeRefs.current[i];
        if (spShade) {
          spShade.style.opacity = (o * 0.45).toFixed(3);
        }
        const cvShade = coverShadeRefs.current[i];
        if (cvShade) {
          cvShade.style.opacity = ((1 - o) * 0.42).toFixed(3);
        }
        const cvFace = coverFaceRefs.current[i];
        if (cvFace) {
          cvFace.style.boxShadow =
            o > 0.08
              ? `0 20px 38px -16px rgba(15, 13, 10, ${(0.42 * o).toFixed(2)})`
              : "none";
        }
      }

      return anyAnimating;
    },
    [books],
  );

  const wakeShelf = useCallback(() => {
    const st = stateRef.current;
    if (books.length === 0 || st.rafId !== null) return;

    const frame = (now: number) => {
      const dt = st.lastTime
        ? Math.min(0.05, (now - st.lastTime) / 1000)
        : 0.016;
      st.lastTime = now;

      const k = st.reduceMotion ? 1 : st.dragging ? 20 : 7.5;
      const factor = st.reduceMotion ? 1 : 1 - Math.exp(-k * dt);
      st.s += (st.T - st.s) * factor;
      if (Math.abs(st.T - st.s) < 0.001) st.s = st.T;

      const viewport = viewportRef.current;
      let onCover = false;
      let tyT = 0;
      let txT = 0;

      if (viewport && !st.reduceMotion) {
        const rect = viewport.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        onCover =
          st.mx >= rect.left &&
          st.mx <= rect.right &&
          st.my >= rect.top &&
          st.my <= rect.bottom &&
          Math.abs(st.mx - cx) < st.cvW * 0.55 &&
          Math.abs(st.my - cy) < st.bookH * 0.52 &&
          Math.abs(st.T - st.s) < 0.25;

        if (onCover) {
          tyT = ((st.mx - cx) / (st.cvW * 0.55)) * 8;
          txT = -((st.my - cy) / (st.bookH * 0.52)) * 5;
        }
      }

      const tf = st.reduceMotion ? 1 : 1 - Math.exp(-8 * dt);
      st.tiltY += (tyT - st.tiltY) * tf;
      st.tiltX += (txT - st.tiltX) * tf;
      if (Math.abs(tyT - st.tiltY) < 0.02) st.tiltY = tyT;
      if (Math.abs(txT - st.tiltX) < 0.02) st.tiltX = txT;

      const nearest = clamp(Math.round(st.s), 0, books.length - 1);
      setActiveIndex((prev) => (prev === nearest ? prev : nearest));

      const liftMoving = layoutShelf(dt, false);
      const settled =
        !st.dragging &&
        st.s === st.T &&
        !liftMoving &&
        st.tiltX === txT &&
        st.tiltY === tyT &&
        !onCover;

      if (settled) {
        layoutShelf(0, true);
        st.rafId = null;
        st.lastTime = 0;
        return;
      }

      st.rafId = window.requestAnimationFrame(frame);
    };

    st.lastTime = 0;
    st.rafId = window.requestAnimationFrame(frame);
  }, [books.length, layoutShelf]);

  const goBook = useCallback(
    (delta: number) => {
      const st = stateRef.current;
      const nextTarget = clamp(Math.round(st.T) + delta, 0, books.length - 1);
      st.T = nextTarget;
      if (st.reduceMotion) {
        st.s = nextTarget;
        setActiveIndex(nextTarget);
        layoutShelf(0.016, true);
      } else {
        wakeShelf();
      }
    },
    [books.length, layoutShelf, wakeShelf],
  );

  const jumpToBook = useCallback(
    (index: number) => {
      const st = stateRef.current;
      const nextTarget = clamp(index, 0, books.length - 1);
      st.T = nextTarget;
      if (st.reduceMotion) {
        st.s = nextTarget;
        setActiveIndex(nextTarget);
        layoutShelf(0.016, true);
      } else {
        wakeShelf();
      }
    },
    [books.length, layoutShelf, wakeShelf],
  );

  useEffect(() => {
    const st = stateRef.current;
    st.reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    st.s = initialIndex;
    st.T = initialIndex;
    st.hoverIdx = -1;
    st.tiltX = 0;
    st.tiltY = 0;
    st.lifts = books.map(() => 0);

    measureShelf();
    layoutShelf(0.016, true);

    const handleResize = () => {
      measureShelf();
      layoutShelf(0.016, st.rafId === null);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
    };
  }, [books, initialIndex, layoutShelf, measureShelf]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const st = stateRef.current;
      st.mx = event.clientX;
      st.my = event.clientY;

      if (st.dragStart) {
        const dx = event.clientX - st.dragStart.x;
        const dy = event.clientY - st.dragStart.y;
        if (!st.dragging && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
          st.dragging = true;
          setIsDragging(true);
        }
        if (st.dragging) {
          st.T = clamp(st.dragStart.T0 - dx / 58, 0, books.length - 1);
          wakeShelf();
        }
      } else if (!st.reduceMotion && viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        if (
          st.mx >= rect.left &&
          st.mx <= rect.right &&
          st.my >= rect.top &&
          st.my <= rect.bottom
        ) {
          wakeShelf();
        }
      }
    };

    const handlePointerUp = () => {
      const st = stateRef.current;
      if (st.dragStart && st.dragging) {
        st.T = clamp(Math.round(st.T), 0, books.length - 1);
        lastDragEndAtRef.current = Date.now();
        wakeShelf();
      }
      st.dragStart = null;
      st.dragging = false;
      setIsDragging(false);
    };

    const handlePointerCancel = () => {
      const st = stateRef.current;
      st.dragStart = null;
      st.dragging = false;
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [books.length, wakeShelf]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const handleWheel = (event: WheelEvent) => {
      if (books.length <= 1) return;
      const isHorizontalIntent =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey;
      if (!isHorizontalIntent) return;

      const primaryDelta =
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (Math.abs(primaryDelta) < 2) return;

      event.preventDefault();
      const st = stateRef.current;
      st.T = clamp(st.T + primaryDelta / 120, 0, books.length - 1);
      if (st.reduceMotion) {
        const snapped = clamp(Math.round(st.T), 0, books.length - 1);
        st.T = snapped;
        st.s = snapped;
        setActiveIndex(snapped);
        layoutShelf(0.016, true);
        return;
      }

      wakeShelf();
      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current);
      }
      wheelSnapTimerRef.current = window.setTimeout(() => {
        st.T = clamp(Math.round(st.T), 0, books.length - 1);
        wakeShelf();
        wheelSnapTimerRef.current = null;
      }, 180);
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      viewport.removeEventListener("wheel", handleWheel);
      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current);
        wheelSnapTimerRef.current = null;
      }
    };
  }, [books.length, layoutShelf, wakeShelf]);

  const activeBook = books[activeIndex] ?? books[0];
  if (!activeBook) return null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goBook(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goBook(1);
    } else if (event.key === "Home") {
      event.preventDefault();
      jumpToBook(0);
    } else if (event.key === "End") {
      event.preventDefault();
      jumpToBook(books.length - 1);
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      event.target === event.currentTarget &&
      activeBook
    ) {
      event.preventDefault();
      onSelectBook(activeBook);
    }
  };

  const activeBadgeLabel = activeBook.badges[0]?.label ?? null;

  return (
    <div
      role="region"
      aria-label="계절 완독 3D 책장 (좌우 방향키로 이동 가능)"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="focus-visible:ring-ring/50 mt-2 rounded-xl outline-none focus-visible:ring-2"
    >
      <div
        ref={viewportRef}
        onPointerDown={(event) => {
          if (books.length <= 1) return;
          stateRef.current.dragStart = {
            x: event.clientX,
            y: event.clientY,
            T0: stateRef.current.T,
          };
          stateRef.current.dragging = false;
        }}
        className={cn(
          "relative h-[245px] touch-pan-y overflow-hidden select-none sm:h-[310px]",
          books.length <= 1
            ? "cursor-default"
            : isDragging
              ? "cursor-grabbing"
              : "cursor-grab",
        )}
      >
        <div
          aria-hidden="true"
          className="from-border-hover/70 pointer-events-none absolute right-[6%] bottom-3 left-[6%] h-2 rounded-full bg-gradient-to-b to-transparent"
        />
        <div
          aria-hidden="true"
          className="from-bg-surface pointer-events-none absolute inset-y-0 left-0 z-20 w-6 bg-gradient-to-r to-transparent sm:w-10"
        />
        <div
          aria-hidden="true"
          className="from-bg-surface pointer-events-none absolute inset-y-0 right-0 z-20 w-6 bg-gradient-to-l to-transparent sm:w-10"
        />

        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            perspective: "2200px",
            perspectiveOrigin: "50% 48%",
          }}
        >
          <div
            ref={stageRef}
            className="pointer-events-none absolute top-[112px] left-1/2 h-0 w-0 sm:top-[142px]"
            style={
              {
                transformStyle: "preserve-3d",
                transform: "translateZ(calc(var(--cv-w) / -2 - 52px))",
                "--book-h": "232px",
                "--cv-w": "154px",
              } as CSSProperties
            }
          >
            {books.map((book, idx) => {
              const palette = getSpinePalette(book.spineToneIndex);
              const authorShort = (book.userBook.book.author || "")
                .split(" ")[0]
                .slice(0, 4);
              const isActive = idx === activeIndex;

              return (
                <div
                  key={book.userBook.id}
                  ref={(el) => {
                    nodeRefs.current[idx] = el;
                  }}
                  role="button"
                  tabIndex={-1}
                  aria-label={`${book.userBook.book.title}, ${book.userBook.book.author || "저자 미상"}, ${book.pages}페이지`}
                  onPointerEnter={() => {
                    stateRef.current.hoverIdx = idx;
                    wakeShelf();
                  }}
                  onPointerLeave={() => {
                    if (stateRef.current.hoverIdx === idx) {
                      stateRef.current.hoverIdx = -1;
                      wakeShelf();
                    }
                  }}
                  onClick={() => {
                    if (Date.now() - lastDragEndAtRef.current < 220) return;
                    const r = idx - stateRef.current.s;
                    if (Math.abs(r) < 0.45) {
                      onSelectBook(book);
                    } else {
                      jumpToBook(idx);
                    }
                  }}
                  className={cn(
                    "pointer-events-auto absolute top-0 left-0 h-0 w-0 cursor-pointer p-0 focus-visible:outline-none",
                    isActive && "group",
                  )}
                  style={
                    {
                      transformStyle: "preserve-3d",
                      willChange: "auto",
                      "--ws": `${book.spineWidthPx}px`,
                    } as CSSProperties
                  }
                >
                  {/* 책등 (Spine) */}
                  <div
                    className="pointer-events-auto absolute flex flex-col items-center justify-between overflow-hidden rounded-[3px] border border-black/15 px-1 py-2.5 shadow-[inset_4px_0_8px_rgba(255,255,255,0.14),inset_-4px_0_8px_rgba(0,0,0,0.18),0_10px_18px_-12px_rgba(0,0,0,0.35)] dark:border-white/10"
                    style={{
                      top: "calc(var(--book-h) / -2)",
                      height: "var(--book-h)",
                      width: "var(--ws)",
                      left: "calc(var(--ws) / -2)",
                      transform: "translateZ(calc(var(--cv-w) / 2))",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      backgroundColor: palette.bg,
                      color: palette.fg,
                    }}
                  >
                    <svg
                      className="size-3.5 shrink-0 opacity-90"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {renderGenreGlyph(book.genreKey)}
                    </svg>
                    <span
                      className="overflow-hidden text-[12.5px] leading-tight font-semibold tracking-normal text-ellipsis whitespace-nowrap antialiased sm:text-[13px]"
                      style={{
                        writingMode: "vertical-rl",
                        textOrientation: "mixed",
                        maxHeight: "calc(var(--book-h) - 60px)",
                      }}
                    >
                      {book.userBook.book.title}
                    </span>
                    {book.spineWidthPx >= 44 && authorShort ? (
                      <span className="max-w-full truncate text-[9px] font-medium opacity-85">
                        {authorShort}
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="h-px w-3 bg-current opacity-30"
                      />
                    )}
                    <div
                      ref={(el) => {
                        spineShadeRefs.current[idx] = el;
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-black opacity-0"
                    />
                  </div>

                  {/* 표지 (Cover) */}
                  <div
                    ref={(el) => {
                      coverFaceRefs.current[idx] = el;
                    }}
                    className={cn(
                      "bg-bg-elevated pointer-events-auto absolute rounded-[3px] border border-black/15 dark:border-white/15",
                      isActive && "cursor-pointer",
                    )}
                    style={{
                      top: "calc(var(--book-h) / -2)",
                      height: "var(--book-h)",
                      width: "var(--cv-w)",
                      left: "calc(var(--cv-w) / -2)",
                      transform:
                        "rotateY(90deg) translateZ(calc(var(--ws) / 2))",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                    }}
                  >
                    <BookCoverArtwork
                      book={book}
                      seasonColor={seasonColor}
                      className="rounded-[2px]"
                      highRes
                    />
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2 bottom-2 z-10 rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white opacity-0 shadow-sm backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100"
                      >
                        기록 보기
                      </span>
                    ) : null}
                    <div
                      ref={(el) => {
                        coverShadeRefs.current[idx] = el;
                      }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-black opacity-0"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 하단 캡션 & 네비게이션 */}
      <div className="mt-2 flex flex-col items-center gap-2 text-center">
        <div className="grid w-full grid-cols-[36px_minmax(0,1fr)_36px] items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 rounded-lg"
            aria-label="이전 책"
            disabled={activeIndex <= 0}
            onClick={() => goBook(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>

          <div aria-live="polite" className="min-w-0 space-y-1">
            <h3 className="typo-heading-sm text-text-primary truncate sm:text-lg">
              {activeBook.userBook.book.title}
            </h3>
            <p className="typo-body-sm flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
              <span className="text-text-secondary font-medium">
                {activeBook.userBook.book.author || "저자 미상"}
              </span>
              <span className="text-text-tertiary">
                {activeBook.genreLabel}
              </span>
              <span className="text-text-tertiary tabular-nums">
                {activeBook.pages.toLocaleString()}p
              </span>
            </p>
            <p className="typo-caption text-text-tertiary flex flex-wrap items-center justify-center gap-x-3 gap-y-1 tabular-nums">
              <span>{formatShortDate(activeBook.userBook.end_date)} 완독</span>
              <span>{formatStars(activeBook.userBook.rating)}</span>
              {activeBadgeLabel ? (
                <span className="bg-accent-indigo/12 text-accent-indigo-text rounded-full px-2 py-0.5 text-[11px] font-medium">
                  {activeBadgeLabel}
                </span>
              ) : null}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 rounded-lg"
            aria-label="다음 책"
            disabled={activeIndex >= books.length - 1}
            onClick={() => goBook(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {books.length > 1 && books.length <= 12 ? (
          <div className="flex items-center justify-center gap-1">
            {books.map((book, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={book.userBook.id}
                  type="button"
                  aria-label={`${book.userBook.book.title} 선택`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => jumpToBook(idx)}
                  className="focus-visible:ring-ring/50 grid min-h-6 min-w-6 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2"
                >
                  <span
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      isSelected ? "w-4.5" : "bg-border-hover w-1.5",
                    )}
                    style={
                      isSelected ? { backgroundColor: seasonColor } : undefined
                    }
                  />
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="pt-1">
          <Button
            type="button"
            size="sm"
            onClick={() => onSelectBook(activeBook)}
          >
            이 책의 기록 보기
          </Button>
        </div>
      </div>
    </div>
  );
}
