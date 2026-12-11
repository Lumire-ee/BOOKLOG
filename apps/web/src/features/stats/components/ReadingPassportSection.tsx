import { useMemo, useRef, useState } from "react";
import {
  Award,
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Feather,
  Flame,
  Plane,
  PlaneTakeoff,
  Route,
  Sparkles,
  Stamp,
  Star,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PassportStampSvg from "@/features/stats/components/PassportStampSvg";
import {
  PASSPORT_GENRE_STAMPS,
  PASSPORT_SEASONS,
  buildPassportNumber,
  computePassportData,
  extractNoteExcerpt,
  type ActiveSeason,
  type InFlightBook,
  type PassportStamp,
  type PassportVisa,
  type PassportVisaId,
  type StampBadge,
  type VisaTierLevel,
} from "@/features/stats/lib/passport";
import { useBookDetail } from "@/hooks/useBookDetail";
import type { UserBookWithInfo } from "@/shared/types/db";

const STAMPS_PER_PAGE = 6;
const STAMPS_PER_SPREAD = STAMPS_PER_PAGE * 2;
const ACTIVE_SEASONS: readonly ActiveSeason[] = [
  "spring",
  "summer",
  "autumn",
  "winter",
];
const VISA_TIER_NAMES = ["Tier I", "Tier II", "Tier III", "Tier IV"] as const;
const NEXT_TIER_LABELS: Record<VisaTierLevel, string> = {
  0: "Tier I",
  1: "Tier II",
  2: "Tier III",
  3: "Tier IV",
  4: "Tier IV",
};
const NEXT_TIER_STYLE_LEVEL: Record<VisaTierLevel, VisaTierLevel> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 4,
};
const STEP_TIER_LEVELS = [
  1, 2, 3, 4,
] as const satisfies readonly VisaTierLevel[];

type VisaTierStyle = {
  cardClass: string;
  badgeClass: string;
  barClass: string;
  iconBoxClass: string;
  stepClass: string;
};

const VISA_TIER_STYLES: Record<VisaTierLevel, VisaTierStyle> = {
  0: {
    cardClass:
      "border-border-hover bg-bg-surface border-dashed opacity-80 before:bg-border-hover",
    badgeClass: "bg-bg-surface-subtitle text-text-tertiary",
    barClass: "bg-text-tertiary",
    iconBoxClass: "bg-bg-surface-subtitle text-text-tertiary",
    stepClass:
      "border-border-default bg-bg-base/50 text-text-tertiary border-dashed opacity-60",
  },
  1: {
    cardClass:
      "border-[#7c4f32]/30 bg-[#7c4f32]/[0.07] before:bg-[#7c4f32] dark:border-[#b88462]/35 dark:bg-[#b88462]/[0.11] dark:before:bg-[#b88462]",
    badgeClass:
      "bg-[#7c4f32] text-[#fcfbf8] dark:bg-[#b88462] dark:text-[#1f1610]",
    barClass: "bg-[#7c4f32] dark:bg-[#b88462]",
    iconBoxClass:
      "bg-[#7c4f32]/12 text-[#7c4f32] dark:bg-[#b88462]/18 dark:text-[#b88462]",
    stepClass:
      "border-[#7c4f32]/55 bg-[#7c4f32]/12 text-[#7c4f32] dark:border-[#b88462]/55 dark:bg-[#b88462]/16 dark:text-[#b88462]",
  },
  2: {
    cardClass:
      "border-[#64707d]/30 bg-[#64707d]/[0.07] before:bg-[#64707d] dark:border-[#b8c4d0]/35 dark:bg-[#b8c4d0]/[0.11] dark:before:bg-[#b8c4d0]",
    badgeClass: "bg-[#64707d] text-white dark:bg-[#b8c4d0] dark:text-[#171b20]",
    barClass: "bg-[#64707d] dark:bg-[#b8c4d0]",
    iconBoxClass:
      "bg-[#64707d]/12 text-[#64707d] dark:bg-[#b8c4d0]/18 dark:text-[#b8c4d0]",
    stepClass:
      "border-[#64707d]/55 bg-[#64707d]/12 text-[#64707d] dark:border-[#b8c4d0]/55 dark:bg-[#b8c4d0]/16 dark:text-[#b8c4d0]",
  },
  3: {
    cardClass:
      "border-[#c89412]/35 bg-[#c89412]/[0.08] before:bg-[#c89412] dark:border-[#f0c040]/40 dark:bg-[#f0c040]/[0.12] dark:before:bg-[#f0c040]",
    badgeClass: "bg-[#c89412] text-white dark:bg-[#f0c040] dark:text-[#241a03]",
    barClass: "bg-[#c89412] dark:bg-[#f0c040]",
    iconBoxClass:
      "bg-[#c89412]/14 text-[#c89412] dark:bg-[#f0c040]/18 dark:text-[#f0c040]",
    stepClass:
      "border-[#c89412]/60 bg-[#c89412]/14 text-[#a37608] dark:border-[#f0c040]/60 dark:bg-[#f0c040]/18 dark:text-[#f0c040]",
  },
  4: {
    cardClass:
      "border-[#2c86a8]/50 bg-[#2c86a8]/[0.08] before:bg-[#2c86a8] dark:border-[#8ce0f7]/55 dark:bg-[#8ce0f7]/[0.12] dark:before:bg-[#8ce0f7]",
    badgeClass: "bg-[#2c86a8] text-white dark:bg-[#8ce0f7] dark:text-[#0c2029]",
    barClass: "bg-[#2c86a8] dark:bg-[#8ce0f7]",
    iconBoxClass:
      "bg-[#2c86a8]/14 text-[#2c86a8] dark:bg-[#8ce0f7]/18 dark:text-[#8ce0f7]",
    stepClass:
      "border-[#2c86a8]/60 bg-[#2c86a8]/14 text-[#226e8a] dark:border-[#8ce0f7]/60 dark:bg-[#8ce0f7]/18 dark:text-[#8ce0f7]",
  },
};

const VISA_ICONS: Record<PassportVisaId, LucideIcon> = {
  total_books: BookMarked,
  mileage: Route,
  long_haul: PlaneTakeoff,
  express: Zap,
  monthly_streak: Flame,
  best_month: Crown,
  careful_log: Feather,
  horizon: Compass,
};

function renderStampBadgeIcon(code: StampBadge["code"]) {
  switch (code) {
    case "LONG":
      return <PlaneTakeoff className="text-accent-indigo size-3.5 shrink-0" />;
    case "EXP":
      return <Zap className="text-accent-orange size-3.5 shrink-0" />;
    case "BEST":
      return (
        <Star className="fill-accent-yellow text-accent-yellow size-3.5 shrink-0" />
      );
  }
}

const numberFormatter = new Intl.NumberFormat("ko-KR");

type PassportSubTab = "id" | "stamps" | "visas";

type ReadingPassportSectionProps = {
  userBooks: UserBookWithInfo[];
  userId: string | null;
  userCreatedAt?: string;
  displayNickname: string;
  isGuest: boolean;
  initialStampId?: string | null;
};

function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

function buildMrzLines(
  passportNumber: string,
  nickname: string,
): [string, string] {
  const safeName = nickname
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 14);
  const nameToken = safeName || "READER";
  const line1 = `P<BLG${nameToken}`.padEnd(36, "<").slice(0, 36);
  const normalizedNo = passportNumber.replace(/[^A-Z0-9]/g, "");
  const line2 = `${normalizedNo}<<BOOKLOG`.padEnd(36, "<").slice(0, 36);
  return [line1, line2];
}

export default function ReadingPassportSection({
  userBooks,
  userId,
  userCreatedAt,
  displayNickname,
  isGuest,
  initialStampId = null,
}: ReadingPassportSectionProps) {
  const [yearFilter, setYearFilter] = useState<number | "all">("all");
  const [subTab, setSubTab] = useState<PassportSubTab>(() =>
    initialStampId ? "stamps" : "id",
  );
  const [selectedStampId, setSelectedStampId] = useState<string | null>(
    initialStampId,
  );
  const [selectedVisaId, setSelectedVisaId] =
    useState<PassportVisaId>("total_books");
  const [inFlightIndex, setInFlightIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);

  const passport = useMemo(
    () => computePassportData(userBooks, yearFilter),
    [userBooks, yearFilter],
  );

  const [stampSpreadPage, setStampSpreadPage] = useState<number>(() => {
    if (!initialStampId) return 0;
    const initialData = computePassportData(userBooks, "all");
    const idx = initialData.stamps.findIndex(
      (item) => item.userBookId === initialStampId,
    );
    return idx >= 0 ? Math.floor(idx / STAMPS_PER_SPREAD) : 0;
  });

  const passportNumber = useMemo(
    () => buildPassportNumber(userId, userCreatedAt),
    [userId, userCreatedAt],
  );

  const [mrzLine1, mrzLine2] = useMemo(
    () => buildMrzLines(passportNumber, displayNickname),
    [passportNumber, displayNickname],
  );

  const avatarInitial = displayNickname.trim().charAt(0).toUpperCase() || "B";

  const inFlightTotal = passport.inFlightBooks.length;
  const safeInFlightIndex =
    inFlightTotal > 0 ? inFlightIndex % inFlightTotal : 0;

  function handleInFlightPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (inFlightTotal <= 1) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    didSwipeRef.current = false;
    setIsDraggingCard(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleInFlightPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      didSwipeRef.current = true;
    }
    setDragOffset({
      x: Math.max(-140, Math.min(140, dx)),
      y: Math.max(-40, Math.min(110, dy)),
    });
  }

  function handleInFlightPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    if (inFlightTotal > 1) {
      if (dy > 44 || dx < -48) {
        setInFlightIndex((prev) => (prev + 1) % inFlightTotal);
      } else if (dx > 48 || dy < -44) {
        setInFlightIndex((prev) => (prev - 1 + inFlightTotal) % inFlightTotal);
      }
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartRef.current = null;
    setIsDraggingCard(false);
    setDragOffset({ x: 0, y: 0 });
  }

  function handleInFlightClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (!didSwipeRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    didSwipeRef.current = false;
  }

  function renderInFlightCard(book: InFlightBook, isBackground = false) {
    const content = (
      <>
        <div className="flex items-center justify-between gap-2">
          <p className="typo-label-sm text-text-primary truncate">
            {book.title}
          </p>
          {book.progressPercent !== null ? (
            <span className="bg-accent-indigo/12 text-accent-indigo typo-caption shrink-0 rounded-full px-2 py-0.5 font-semibold tabular-nums">
              {book.progressPercent}%
            </span>
          ) : null}
        </div>
        <p className="typo-caption text-text-tertiary mt-0.5 truncate">
          {book.author}
        </p>
        <p className="typo-caption text-text-secondary mt-1 flex flex-wrap items-center gap-x-2 tabular-nums">
          {book.totalPages !== null ? (
            <>
              <span>
                {formatNumber(book.currentPage)} /{" "}
                {formatNumber(book.totalPages)}p
              </span>
              <span>착륙까지 {formatNumber(book.remainingPages ?? 0)}km</span>
            </>
          ) : (
            <span>{formatNumber(book.currentPage)}p</span>
          )}
        </p>
        {book.progressPercent !== null ? (
          <div className="bg-bg-surface-subtitle mt-2 h-1.5 w-full overflow-hidden rounded-full">
            <div
              className="bg-accent-indigo h-full rounded-full"
              style={{ width: `${book.progressPercent}%` }}
            />
          </div>
        ) : null}
      </>
    );

    if (isBackground) {
      return (
        <div
          aria-hidden="true"
          className="border-border-default bg-bg-surface rounded-xl border px-3.5 py-2.5 shadow-xs"
        >
          {content}
        </div>
      );
    }

    return (
      <Link
        to="/home"
        draggable={false}
        className="border-border-default bg-bg-surface hover:border-border-hover block rounded-xl border px-3.5 py-2.5 shadow-xs transition-colors"
      >
        {content}
      </Link>
    );
  }

  const totalSpreadPages = Math.max(
    1,
    Math.ceil(passport.stamps.length / STAMPS_PER_SPREAD),
  );
  const currentSpreadPage = Math.min(stampSpreadPage, totalSpreadPages - 1);

  const spreadStamps = useMemo(() => {
    const start = currentSpreadPage * STAMPS_PER_SPREAD;
    return passport.stamps.slice(start, start + STAMPS_PER_SPREAD);
  }, [passport.stamps, currentSpreadPage]);

  const leftPageStamps = spreadStamps.slice(0, STAMPS_PER_PAGE);
  const rightPageStamps = spreadStamps.slice(
    STAMPS_PER_PAGE,
    STAMPS_PER_SPREAD,
  );

  const resolvedStampId = useMemo(() => {
    if (passport.stamps.length === 0) return null;
    if (
      selectedStampId &&
      passport.stamps.some((item) => item.userBookId === selectedStampId)
    ) {
      return selectedStampId;
    }
    return passport.stamps[passport.stamps.length - 1]?.userBookId ?? null;
  }, [passport.stamps, selectedStampId]);

  const selectedStamp: PassportStamp | null = useMemo(
    () =>
      passport.stamps.find((item) => item.userBookId === resolvedStampId) ??
      null,
    [passport.stamps, resolvedStampId],
  );

  const { data: selectedBookDetail } = useBookDetail(
    subTab === "stamps" ? resolvedStampId : null,
  );

  const noteExcerpt = useMemo(
    () => extractNoteExcerpt(selectedBookDetail?.notes_md ?? null),
    [selectedBookDetail?.notes_md],
  );

  const nextTargetVisa: PassportVisa | null = useMemo(
    () => passport.visas.find((visa) => !visa.isMaxTier) ?? null,
    [passport.visas],
  );

  const resolvedVisaId = useMemo<PassportVisaId>(() => {
    if (passport.visas.some((visa) => visa.id === selectedVisaId)) {
      return selectedVisaId;
    }
    return passport.visas[0]?.id ?? "total_books";
  }, [passport.visas, selectedVisaId]);

  const selectedVisa: PassportVisa | null = useMemo(
    () => passport.visas.find((visa) => visa.id === resolvedVisaId) ?? null,
    [passport.visas, resolvedVisaId],
  );

  const recentStamps = useMemo(
    () => passport.stamps.slice(-3).reverse(),
    [passport.stamps],
  );

  const handleYearFilterChange = (nextYear: number | "all") => {
    setYearFilter(nextYear);
    setStampSpreadPage(0);
  };

  const handleOpenStamp = (userBookId: string) => {
    const idx = passport.stamps.findIndex(
      (item) => item.userBookId === userBookId,
    );
    if (idx >= 0) {
      setStampSpreadPage(Math.floor(idx / STAMPS_PER_SPREAD));
    }
    setSelectedStampId(userBookId);
    setSubTab("stamps");
  };

  const handleOpenVisa = (visaId: PassportVisaId) => {
    setSelectedVisaId(visaId);
    setSubTab("visas");
  };

  const passportSurfaceStyle = {
    backgroundImage:
      "radial-gradient(color-mix(in srgb, var(--color-border-hover) 55%, transparent) 1px, transparent 1px)",
    backgroundSize: "14px 14px",
  };

  return (
    <div className="space-y-5">
      {/* 상단 바: 연도 필터 + 여행자 등급 배지 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {passport.availableYears.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => handleYearFilterChange("all")}
                aria-pressed={yearFilter === "all"}
                className={`typo-label-sm cursor-pointer rounded-full border px-3 py-1 transition-colors ${
                  yearFilter === "all"
                    ? "border-action-primary bg-action-primary text-text-inverse"
                    : "border-border-default bg-bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary"
                }`}
              >
                전체
              </button>
              {passport.availableYears.map((year) => {
                const active = yearFilter === year;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => handleYearFilterChange(year)}
                    aria-pressed={active}
                    className={`typo-label-sm cursor-pointer rounded-full border px-3 py-1 tabular-nums transition-colors ${
                      active
                        ? "border-action-primary bg-action-primary text-text-inverse"
                        : "border-border-default bg-bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary"
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </>
          ) : null}
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#c89412]/40 bg-[#c89412]/12 px-3 py-1 dark:border-[#f0c040]/40 dark:bg-[#f0c040]/15">
          <Award className="size-3.5 shrink-0 text-[#a37608] dark:text-[#f0c040]" />
          <span className="typo-label-sm font-semibold text-[#a37608] dark:text-[#f0c040]">
            {passport.tier.name}
          </span>
          <span className="typo-caption text-[#a37608]/85 tabular-nums dark:text-[#f0c040]/85">
            비자 {passport.unlockedVisaCount}/8
          </span>
        </div>
      </div>

      {/* 여권 서브 탭 */}
      <div
        role="tablist"
        aria-label="독서 여권 섹션"
        className="border-border-default flex items-center gap-1 border-b"
      >
        {(
          [
            { id: "id", label: "내 여권" },
            { id: "stamps", label: `스탬프 (${passport.stamps.length})` },
            { id: "visas", label: `비자 (${passport.unlockedVisaCount}/8)` },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`typo-label-md -mb-px cursor-pointer border-b-2 px-3.5 py-2.5 tabular-nums transition-colors ${
                active
                  ? "border-accent-indigo text-text-primary"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. 내 여권 탭 */}
      {subTab === "id" ? (
        <div className="space-y-3">
          <section
            style={passportSurfaceStyle}
            className="border-border-hover bg-bg-surface elevation-float relative grid grid-cols-1 overflow-hidden rounded-2xl border lg:grid-cols-2 lg:after:pointer-events-none lg:after:absolute lg:after:inset-y-0 lg:after:left-1/2 lg:after:w-6 lg:after:-translate-x-1/2 lg:after:bg-gradient-to-r lg:after:from-transparent lg:after:via-black/10 lg:after:to-transparent dark:lg:after:via-black/35"
          >
            {/* 좌측 내 여권 */}
            <div className="flex flex-col justify-between gap-6 p-5 sm:p-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-text-tertiary text-[10px] font-semibold tracking-[0.18em] uppercase">
                      REPUBLIC OF BOOKLOG
                    </p>
                    <h2 className="typo-heading-sm text-text-primary mt-0.5 tracking-[0.08em] uppercase">
                      PASSPORT
                    </h2>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] uppercase ${
                      isGuest
                        ? "border-accent-orange/40 bg-accent-orange/10 text-accent-orange"
                        : "border-accent-indigo/40 bg-accent-indigo/10 text-accent-indigo"
                    }`}
                  >
                    {isGuest
                      ? "TEMPORARY PASS"
                      : `${yearFilter === "all" ? new Date().getFullYear() : yearFilter} EDITION`}
                  </span>
                </div>

                {/* 아바타 + 소지자 정보 */}
                <div className="flex items-center gap-4">
                  <div
                    aria-hidden="true"
                    className="border-border-hover bg-bg-surface-subtitle text-text-primary flex size-16 shrink-0 items-center justify-center rounded-xl border text-2xl font-semibold"
                  >
                    {avatarInitial}
                  </div>
                  <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2.5">
                    <div className="min-w-0">
                      <dt className="text-text-tertiary text-[11px]">소지자</dt>
                      <dd className="typo-label-md text-text-primary truncate">
                        {displayNickname}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-text-tertiary text-[11px]">
                        여권 번호
                      </dt>
                      <dd className="typo-label-md text-text-primary truncate font-mono tabular-nums">
                        {passportNumber}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-text-tertiary text-[11px]">
                        여행자 등급
                      </dt>
                      <dd className="typo-label-md text-text-primary truncate">
                        {passport.tier.name}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-text-tertiary text-[11px]">비자</dt>
                      <dd className="typo-label-md text-text-primary tabular-nums">
                        {passport.unlockedVisaCount} / 8
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 사계절 칩 4개 */}
                <div className="grid grid-cols-4 gap-2">
                  {ACTIVE_SEASONS.map((seasonKey) => {
                    const meta = PASSPORT_SEASONS[seasonKey];
                    const count = passport.seasonCounts[seasonKey];
                    return (
                      <div
                        key={seasonKey}
                        className="border-border-default bg-bg-base/70 flex flex-col items-center rounded-lg border px-2 py-2"
                      >
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="typo-caption text-text-secondary mt-1">
                          {meta.label}
                        </span>
                        <span className="typo-label-sm text-text-primary tabular-nums">
                          {count}권
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* 핵심 지표 3개 */}
                <div className="border-border-default bg-bg-base/60 grid grid-cols-3 divide-x rounded-xl border">
                  <div className="border-border-default px-3 py-2.5 text-center">
                    <p className="text-text-tertiary text-[11px]">스탬프</p>
                    <p className="typo-label-md text-text-primary mt-0.5 tabular-nums">
                      {formatNumber(passport.stamps.length)}
                    </p>
                  </div>
                  <div className="border-border-default px-3 py-2.5 text-center">
                    <p className="text-text-tertiary text-[11px]">비행 거리</p>
                    <p className="typo-label-md text-text-primary mt-0.5 tabular-nums">
                      {formatNumber(passport.totalDistanceKm)}km
                    </p>
                  </div>
                  <div className="border-border-default px-3 py-2.5 text-center">
                    <p className="text-text-tertiary text-[11px]">비자</p>
                    <p className="typo-label-md text-text-primary mt-0.5 tabular-nums">
                      {passport.unlockedVisaCount}/8
                    </p>
                  </div>
                </div>
              </div>

              {/* MRZ 코드 */}
              <div
                aria-hidden="true"
                className="border-border-default text-text-tertiary overflow-hidden border-t pt-3 font-mono text-[10px] leading-4 tracking-[0.14em] select-none"
              >
                <p className="truncate">{mrzLine1}</p>
                <p className="truncate">{mrzLine2}</p>
              </div>
            </div>

            {/* 우측 현황면 */}
            <div className="border-border-default flex flex-col justify-between gap-5 border-t p-5 sm:p-6 lg:border-t-0 lg:border-l">
              {/* 비행 중 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="typo-label-md text-text-primary inline-flex items-center gap-1.5">
                    <Plane className="text-accent-indigo size-4" />
                    비행 중
                  </h3>
                  <Link
                    to="/home"
                    className="bg-accent-indigo/12 text-accent-indigo hover:bg-accent-indigo/20 typo-caption shrink-0 rounded-md px-2.5 py-1 font-semibold transition-colors"
                  >
                    홈에서 이어 읽기 →
                  </Link>
                </div>

                {inFlightTotal === 0 ? (
                  <p className="border-border-default bg-bg-base/50 typo-body-sm text-text-tertiary rounded-xl border border-dashed px-3.5 py-3">
                    비행 중인 책 없음
                  </p>
                ) : inFlightTotal === 1 ? (
                  renderInFlightCard(passport.inFlightBooks[0])
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="relative min-w-0 flex-1 pb-4">
                      {inFlightTotal >= 3 ? (
                        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 translate-y-3.5 scale-[0.92] opacity-55 transition-transform duration-200">
                          {renderInFlightCard(
                            passport.inFlightBooks[
                              (safeInFlightIndex + 2) % inFlightTotal
                            ],
                            true,
                          )}
                        </div>
                      ) : null}

                      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 translate-y-2 scale-[0.96] opacity-80 transition-transform duration-200">
                        {renderInFlightCard(
                          passport.inFlightBooks[
                            (safeInFlightIndex + 1) % inFlightTotal
                          ],
                          true,
                        )}
                      </div>

                      <div
                        onPointerDown={handleInFlightPointerDown}
                        onPointerMove={handleInFlightPointerMove}
                        onPointerUp={handleInFlightPointerEnd}
                        onPointerCancel={handleInFlightPointerEnd}
                        onClickCapture={handleInFlightClickCapture}
                        style={{
                          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.03}deg)`,
                        }}
                        className={`relative z-30 touch-none select-none ${
                          isDraggingCard
                            ? ""
                            : "transition-transform duration-200 ease-out"
                        }`}
                      >
                        {renderInFlightCard(
                          passport.inFlightBooks[safeInFlightIndex],
                        )}
                      </div>
                    </div>

                    <div
                      aria-label="비행 중인 도서 순서"
                      className="flex shrink-0 flex-col items-center justify-center gap-1.5 pb-4"
                    >
                      {passport.inFlightBooks.map((book, idx) => {
                        const isCurrent = idx === safeInFlightIndex;
                        return (
                          <button
                            key={book.userBookId}
                            type="button"
                            aria-label={`${idx + 1}번째 비행 도서 보기`}
                            aria-current={isCurrent ? "true" : undefined}
                            onClick={() => setInFlightIndex(idx)}
                            className={`w-1.5 cursor-pointer rounded-full transition-all ${
                              isCurrent
                                ? "bg-accent-indigo h-4"
                                : "bg-border-hover hover:bg-text-tertiary h-1.5"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 최근 스탬프 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="typo-label-md text-text-primary inline-flex items-center gap-1.5">
                    <Stamp className="text-accent-indigo size-4" />
                    최근 스탬프
                  </h3>
                  {passport.stamps.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSubTab("stamps")}
                      className="typo-caption text-text-secondary hover:text-text-primary cursor-pointer transition-colors"
                    >
                      전체 보기
                    </button>
                  ) : null}
                </div>

                {recentStamps.length === 0 ? (
                  <p className="border-border-default bg-bg-base/50 typo-body-sm text-text-tertiary rounded-xl border border-dashed px-3.5 py-3">
                    스탬프 없음
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {recentStamps.map((stamp) => (
                      <button
                        key={stamp.userBookId}
                        type="button"
                        onClick={() => handleOpenStamp(stamp.userBookId)}
                        className="border-border-default bg-bg-base/70 hover:border-border-hover flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors"
                      >
                        <span
                          style={{
                            transform: `rotate(${stamp.rotationDeg}deg)`,
                          }}
                        >
                          <PassportStampSvg stamp={stamp} size={64} />
                        </span>
                        <span className="typo-caption text-text-primary w-full truncate text-center">
                          {stamp.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 다음 비자 */}
              <div className="space-y-2">
                <h3 className="typo-label-md text-text-primary">다음 비자</h3>
                {nextTargetVisa ? (
                  (() => {
                    const NextVisaIcon = VISA_ICONS[nextTargetVisa.id];
                    const nextStyle =
                      VISA_TIER_STYLES[
                        NEXT_TIER_STYLE_LEVEL[nextTargetVisa.tierLevel]
                      ];
                    return (
                      <button
                        type="button"
                        onClick={() => handleOpenVisa(nextTargetVisa.id)}
                        className="border-border-default bg-bg-base/70 hover:border-border-hover w-full cursor-pointer rounded-xl border px-3.5 py-3 text-left transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md ${nextStyle.iconBoxClass}`}
                            >
                              <NextVisaIcon className="size-3.5" />
                            </span>
                            <span className="typo-label-sm text-text-primary truncate">
                              {nextTargetVisa.name}
                            </span>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${nextStyle.badgeClass}`}
                            >
                              {NEXT_TIER_LABELS[nextTargetVisa.tierLevel]}
                            </span>
                          </div>
                          <span className="typo-caption text-text-secondary shrink-0 tabular-nums">
                            {formatNumber(nextTargetVisa.current)} /{" "}
                            {formatNumber(
                              nextTargetVisa.nextGoal ?? nextTargetVisa.goal,
                            )}
                            {nextTargetVisa.unit}
                          </span>
                        </div>
                        <div className="bg-bg-surface-subtitle mt-2 h-1.5 w-full overflow-hidden rounded-full">
                          <div
                            className={`h-full rounded-full ${nextStyle.barClass}`}
                            style={{
                              width: `${nextTargetVisa.progressPercent}%`,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })()
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#2c86a8]/50 bg-[#2c86a8]/12 px-3.5 py-3 text-sm font-semibold text-[#226e8a] dark:border-[#8ce0f7]/50 dark:bg-[#8ce0f7]/16 dark:text-[#8ce0f7]">
                    <Check className="size-4 shrink-0" />
                    모든 비자 Tier IV 달성
                  </div>
                )}
              </div>
            </div>
          </section>

          {isGuest ? (
            <div className="text-right">
              <Link
                to="/login"
                className="typo-label-sm text-accent-indigo hover:underline"
              >
                로그인하고 영구 여권 발급받기
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 2. 스탬프 탭 */}
      {subTab === "stamps" ? (
        passport.stamps.length === 0 ? (
          <div className="border-border-default bg-bg-surface typo-body-sm text-text-secondary rounded-2xl border px-6 py-14 text-center">
            완독한 책이 없습니다
          </div>
        ) : (
          <div className="space-y-4">
            <section
              style={passportSurfaceStyle}
              className="border-border-hover bg-bg-surface elevation-float relative grid grid-cols-1 overflow-hidden rounded-2xl border lg:grid-cols-2 lg:after:pointer-events-none lg:after:absolute lg:after:inset-y-0 lg:after:left-1/2 lg:after:w-6 lg:after:-translate-x-1/2 lg:after:bg-gradient-to-r lg:after:from-transparent lg:after:via-black/10 lg:after:to-transparent dark:lg:after:via-black/35"
            >
              {[
                {
                  key: "left",
                  pageNumber: currentSpreadPage * 2 + 1,
                  startNum: currentSpreadPage * STAMPS_PER_SPREAD + 1,
                  endNum:
                    currentSpreadPage * STAMPS_PER_SPREAD + STAMPS_PER_PAGE,
                  stamps: leftPageStamps,
                  isRightPage: false,
                },
                {
                  key: "right",
                  pageNumber: currentSpreadPage * 2 + 2,
                  startNum:
                    currentSpreadPage * STAMPS_PER_SPREAD + STAMPS_PER_PAGE + 1,
                  endNum: (currentSpreadPage + 1) * STAMPS_PER_SPREAD,
                  stamps: rightPageStamps,
                  isRightPage: true,
                },
              ].map((page) => {
                const emptyCount = Math.max(
                  0,
                  STAMPS_PER_PAGE - page.stamps.length,
                );
                const hideRightEmptyOnMobile =
                  page.isRightPage && page.stamps.length === 0;
                return (
                  <div
                    key={page.key}
                    className={`flex-col justify-between gap-4 p-5 sm:p-6 ${
                      page.isRightPage
                        ? "border-border-default border-t lg:border-t-0 lg:border-l"
                        : ""
                    } ${hideRightEmptyOnMobile ? "hidden lg:flex" : "flex"}`}
                  >
                    <div className="border-border-default flex items-center justify-between border-b pb-2">
                      <span className="text-text-tertiary text-[11px] font-semibold tracking-wider uppercase">
                        {page.isRightPage
                          ? `PAGE ${String(page.pageNumber).padStart(2, "0")}`
                          : `ENTRY STAMPS PAGE ${String(page.pageNumber).padStart(2, "0")}`}
                      </span>
                      <span className="bg-accent-indigo/12 text-accent-indigo rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                        {page.startNum}~{page.endNum}번 도장
                      </span>
                    </div>

                    <div className="grid grid-cols-2 place-items-center gap-3 sm:grid-cols-3">
                      {page.stamps.map((stamp) => {
                        const selected = stamp.userBookId === resolvedStampId;
                        return (
                          <button
                            key={stamp.userBookId}
                            type="button"
                            onClick={() => setSelectedStampId(stamp.userBookId)}
                            aria-pressed={selected}
                            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-2 transition-all ${
                              selected
                                ? "border-accent-indigo bg-bg-base/90 border-dashed"
                                : "hover:bg-bg-surface-hover border-transparent"
                            }`}
                          >
                            <span
                              style={{
                                transform: `rotate(${stamp.rotationDeg}deg)`,
                              }}
                            >
                              <PassportStampSvg stamp={stamp} size={92} />
                            </span>
                          </button>
                        );
                      })}
                      {Array.from({ length: emptyCount }, (_, idx) => (
                        <div
                          key={`empty-${page.key}-${idx}`}
                          className="flex items-center justify-center p-2"
                        >
                          <div className="border-border-hover/70 text-text-tertiary flex size-[86px] items-center justify-center rounded-full border border-dashed text-center text-[10.5px] opacity-55">
                            빈 사증
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-text-tertiary text-center font-mono text-[11px] tabular-nums">
                      — {String(page.pageNumber).padStart(2, "0")} —
                    </p>
                  </div>
                );
              })}
            </section>

            {/* 페이지네이션 (12개 초과 시) */}
            {passport.stamps.length > STAMPS_PER_SPREAD ? (
              <div className="flex items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentSpreadPage <= 0}
                  onClick={() =>
                    setStampSpreadPage((prev) => Math.max(0, prev - 1))
                  }
                >
                  <ChevronLeft className="size-4" />
                  이전
                </Button>
                <span className="typo-caption text-text-secondary tabular-nums">
                  {currentSpreadPage + 1} / {totalSpreadPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentSpreadPage >= totalSpreadPages - 1}
                  onClick={() =>
                    setStampSpreadPage((prev) =>
                      Math.min(totalSpreadPages - 1, prev + 1),
                    )
                  }
                >
                  다음
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            ) : null}

            {/* 선택된 스탬프 상세 카드 */}
            {selectedStamp ? (
              <article className="border-border-default bg-bg-surface flex flex-col gap-2.5 rounded-2xl border p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="typo-heading-sm text-text-primary">
                      {selectedStamp.title}
                    </h3>
                    <span className="typo-body-sm text-text-secondary">
                      {selectedStamp.author}
                    </span>
                  </div>
                  <span className="bg-accent-indigo/12 text-accent-indigo typo-caption inline-flex flex-wrap items-center gap-x-2 rounded-full px-3 py-1 font-semibold tabular-nums">
                    {selectedStamp.completedDate ? (
                      <span>{selectedStamp.completedDate}</span>
                    ) : null}
                    <span>{PASSPORT_SEASONS[selectedStamp.season].label}</span>
                    <span>
                      {PASSPORT_GENRE_STAMPS[selectedStamp.genreKey].label}
                    </span>
                    <span>{formatNumber(selectedStamp.pages)}km</span>
                    {selectedStamp.rating !== null ? (
                      <span>★{selectedStamp.rating}</span>
                    ) : null}
                  </span>
                </div>

                {selectedStamp.badges.length > 0 || noteExcerpt ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStamp.badges.map((badge) => (
                      <span
                        key={badge.code}
                        className="bg-bg-surface-subtitle text-text-primary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold"
                      >
                        {renderStampBadgeIcon(badge.code)}
                        <span>{badge.label}</span>
                      </span>
                    ))}
                    {noteExcerpt ? (
                      <span className="bg-bg-surface-subtitle text-text-primary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold">
                        <Sparkles className="text-accent-indigo size-3.5 shrink-0" />
                        <span>RECORDED 메모 기록</span>
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {noteExcerpt ? (
                  <blockquote className="border-accent-indigo bg-bg-base/70 text-text-primary rounded-r-lg border-l-2 px-3 py-2 text-sm italic">
                    {noteExcerpt}
                  </blockquote>
                ) : null}

                {selectedStamp.stayDays !== null ? (
                  <p className="typo-caption text-text-secondary tabular-nums">
                    체류 기간 {selectedStamp.stayDays}일
                  </p>
                ) : null}
              </article>
            ) : null}
          </div>
        )
      ) : null}

      {/* 3. 비자 탭 */}
      {subTab === "visas" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {passport.visas.map((visa) => {
              const selected = visa.id === resolvedVisaId;
              const tierStyle = VISA_TIER_STYLES[visa.tierLevel];
              const VisaIcon = VISA_ICONS[visa.id];
              return (
                <button
                  key={visa.id}
                  type="button"
                  onClick={() => setSelectedVisaId(visa.id)}
                  aria-pressed={selected}
                  className={`relative flex cursor-pointer flex-col justify-between gap-2.5 overflow-hidden rounded-xl border py-3.5 pr-3.5 pl-4 text-left transition-all before:absolute before:inset-y-0 before:left-0 before:w-1 ${tierStyle.cardClass} ${
                    selected ? "ring-accent-indigo ring-2" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ${tierStyle.iconBoxClass}`}
                    >
                      <VisaIcon className="size-4" />
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tierStyle.badgeClass}`}
                    >
                      {visa.tierLabel}
                    </span>
                  </div>

                  <span className="typo-label-sm text-text-primary font-bold">
                    {visa.name}
                  </span>

                  <div className="space-y-1.5">
                    <p className="typo-caption text-text-secondary tabular-nums">
                      {visa.isMaxTier
                        ? `${formatNumber(visa.current)}${visa.unit} MAX`
                        : `${formatNumber(visa.current)} / ${formatNumber(visa.nextGoal ?? visa.goal)}${visa.unit}`}
                    </p>
                    <div className="bg-bg-surface-subtitle h-1.5 w-full overflow-hidden rounded-full">
                      <div
                        className={`h-full rounded-full transition-all ${tierStyle.barClass}`}
                        style={{ width: `${visa.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedVisa
            ? (() => {
                const selectedStyle = VISA_TIER_STYLES[selectedVisa.tierLevel];
                const SelectedVisaIcon = VISA_ICONS[selectedVisa.id];
                return (
                  <article className="border-border-default bg-bg-surface rounded-2xl border p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${selectedStyle.iconBoxClass}`}
                        >
                          <SelectedVisaIcon className="size-4" />
                        </span>
                        <h3 className="typo-heading-sm text-text-primary">
                          {selectedVisa.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${selectedStyle.badgeClass}`}
                        >
                          {selectedVisa.tierLabel}
                        </span>
                      </div>
                      <span className="typo-label-md text-text-primary tabular-nums">
                        {selectedVisa.isMaxTier
                          ? "최고 등급"
                          : `${formatNumber(selectedVisa.current)} / ${formatNumber(selectedVisa.nextGoal ?? selectedVisa.goal)}${selectedVisa.unit}`}
                      </span>
                    </div>

                    <p className="typo-body-sm text-text-secondary mt-2">
                      {selectedVisa.conditionText}
                    </p>

                    <div className="mt-3 grid grid-cols-4 gap-2">
                      {selectedVisa.tiers.map((target, idx) => {
                        const stepLevel = STEP_TIER_LEVELS[idx];
                        const achieved = selectedVisa.tierLevel >= stepLevel;
                        const isNext = selectedVisa.tierLevel === idx;
                        return (
                          <div
                            key={VISA_TIER_NAMES[idx]}
                            className={`flex flex-col justify-between gap-1 rounded-xl border px-2.5 py-2 ${
                              achieved
                                ? VISA_TIER_STYLES[stepLevel].stepClass
                                : isNext
                                  ? "border-border-hover bg-bg-base text-text-primary"
                                  : "border-border-default bg-bg-base/50 text-text-tertiary border-dashed opacity-60"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-semibold">
                                {VISA_TIER_NAMES[idx]}
                              </span>
                              {achieved ? (
                                <Check className="size-3 shrink-0" />
                              ) : null}
                            </div>
                            <span className="typo-caption font-semibold tabular-nums">
                              {formatNumber(target)}
                              {selectedVisa.unit}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })()
            : null}
        </div>
      ) : null}
    </div>
  );
}
