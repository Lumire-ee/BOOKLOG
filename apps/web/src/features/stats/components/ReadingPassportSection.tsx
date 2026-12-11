import { useMemo, useState } from "react";
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Plane,
  Stamp,
  Star,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PassportStampSvg from "@/features/stats/components/PassportStampSvg";
import {
  PASSPORT_SEASONS,
  buildPassportNumber,
  computePassportData,
  extractNoteExcerpt,
  type ActiveSeason,
  type PassportStamp,
  type PassportVisa,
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

function formatCompletedDate(completedDate: string | null): string {
  return completedDate ?? "미기재";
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
  const [selectedVisaId, setSelectedVisaId] = useState<string | null>(null);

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

  const nextLockedVisa: PassportVisa | null = useMemo(
    () => passport.visas.find((visa) => !visa.unlocked) ?? null,
    [passport.visas],
  );

  const resolvedVisaId = useMemo(() => {
    if (
      selectedVisaId &&
      passport.visas.some((visa) => visa.id === selectedVisaId)
    ) {
      return selectedVisaId;
    }
    return nextLockedVisa?.id ?? "first";
  }, [passport.visas, selectedVisaId, nextLockedVisa]);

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

  const handleOpenVisa = (visaId: string) => {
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

        <div className="border-border-default bg-bg-surface inline-flex items-center gap-2 rounded-full border px-3 py-1">
          <Award className="text-accent-indigo size-3.5 shrink-0" />
          <span className="typo-label-sm text-text-primary">
            {passport.tier.name}
          </span>
          <span aria-hidden="true" className="text-border-hover">
            ·
          </span>
          <span className="typo-caption text-text-secondary tabular-nums">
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
            { id: "id", label: "신원면" },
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

      {/* 1. 신원면 탭 */}
      {subTab === "id" ? (
        <div className="space-y-3">
          <section
            style={passportSurfaceStyle}
            className="border-border-hover bg-bg-surface grid grid-cols-1 overflow-hidden rounded-2xl border lg:grid-cols-2"
          >
            {/* 좌측 신원면 */}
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
                    {isGuest ? "TEMPORARY PASS" : "BOOKLOG"}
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
                <div className="flex items-center justify-between">
                  <h3 className="typo-label-md text-text-primary inline-flex items-center gap-1.5">
                    <Plane className="text-accent-indigo size-4" />
                    비행 중
                  </h3>
                  <span className="typo-caption text-text-tertiary tabular-nums">
                    {passport.inFlightBooks.length}권
                  </span>
                </div>

                {passport.inFlightBooks.length === 0 ? (
                  <p className="border-border-default bg-bg-base/50 typo-body-sm text-text-tertiary rounded-xl border border-dashed px-3.5 py-3">
                    비행 중인 책 없음
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {passport.inFlightBooks.slice(0, 3).map((book) => (
                      <li key={book.userBookId}>
                        <Link
                          to="/home"
                          className="border-border-default bg-bg-base/70 hover:border-border-hover block rounded-xl border px-3.5 py-2.5 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="typo-label-sm text-text-primary truncate">
                              {book.title}
                            </p>
                            <span className="typo-caption text-text-secondary shrink-0 tabular-nums">
                              {book.progressPercent !== null
                                ? `${book.progressPercent}%`
                                : `${formatNumber(book.currentPage)}p`}
                            </span>
                          </div>
                          <p className="typo-caption text-text-tertiary mt-0.5 truncate">
                            {book.author}
                          </p>
                          {book.progressPercent !== null ? (
                            <div className="bg-bg-surface-subtitle mt-2 h-1.5 w-full overflow-hidden rounded-full">
                              <div
                                className="bg-accent-indigo h-full rounded-full"
                                style={{ width: `${book.progressPercent}%` }}
                              />
                            </div>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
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

              {/* 다음 미달성 비자 */}
              <div className="space-y-2">
                <h3 className="typo-label-md text-text-primary">다음 비자</h3>
                {nextLockedVisa ? (
                  <button
                    type="button"
                    onClick={() => handleOpenVisa(nextLockedVisa.id)}
                    className="border-border-default bg-bg-base/70 hover:border-border-hover w-full cursor-pointer rounded-xl border px-3.5 py-3 text-left transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="typo-label-sm text-text-primary">
                        {nextLockedVisa.name}
                      </span>
                      <span className="typo-caption text-text-secondary tabular-nums">
                        {formatNumber(nextLockedVisa.current)} /{" "}
                        {formatNumber(nextLockedVisa.goal)}
                        {nextLockedVisa.unit}
                      </span>
                    </div>
                    <div className="bg-bg-surface-subtitle mt-2 h-1.5 w-full overflow-hidden rounded-full">
                      <div
                        className="bg-accent-indigo h-full rounded-full"
                        style={{ width: `${nextLockedVisa.progressPercent}%` }}
                      />
                    </div>
                  </button>
                ) : (
                  <div className="border-accent-indigo/40 bg-accent-indigo/10 text-accent-indigo typo-label-sm flex items-center gap-2 rounded-xl border px-3.5 py-3">
                    <Check className="size-4 shrink-0" />
                    모든 비자 달성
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
              className="border-border-hover bg-bg-surface grid grid-cols-1 overflow-hidden rounded-2xl border lg:grid-cols-2"
            >
              {/* 좌측 면 (6개) */}
              <div className="flex flex-col justify-between gap-4 p-5 sm:p-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {leftPageStamps.map((stamp) => {
                    const selected = stamp.userBookId === resolvedStampId;
                    return (
                      <button
                        key={stamp.userBookId}
                        type="button"
                        onClick={() => setSelectedStampId(stamp.userBookId)}
                        aria-pressed={selected}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl p-2 transition-all ${
                          selected
                            ? "bg-bg-base/90 ring-accent-indigo ring-2"
                            : "hover:bg-bg-surface-hover"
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
                </div>
                <p className="text-text-tertiary text-left font-mono text-[11px] tabular-nums">
                  P.{String(currentSpreadPage * 2 + 1).padStart(2, "0")}
                </p>
              </div>

              {/* 우측 면 (6개) */}
              <div className="border-border-default flex flex-col justify-between gap-4 border-t p-5 sm:p-6 lg:border-t-0 lg:border-l">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {rightPageStamps.map((stamp) => {
                    const selected = stamp.userBookId === resolvedStampId;
                    return (
                      <button
                        key={stamp.userBookId}
                        type="button"
                        onClick={() => setSelectedStampId(stamp.userBookId)}
                        aria-pressed={selected}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl p-2 transition-all ${
                          selected
                            ? "bg-bg-base/90 ring-accent-indigo ring-2"
                            : "hover:bg-bg-surface-hover"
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
                </div>
                <p className="text-text-tertiary text-right font-mono text-[11px] tabular-nums">
                  P.{String(currentSpreadPage * 2 + 2).padStart(2, "0")}
                </p>
              </div>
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
              <article className="border-border-default bg-bg-surface rounded-2xl border p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          color: PASSPORT_SEASONS[selectedStamp.season].color,
                          backgroundColor: `${PASSPORT_SEASONS[selectedStamp.season].color}18`,
                        }}
                      >
                        {PASSPORT_SEASONS[selectedStamp.season].label}
                      </span>
                      <span className="typo-caption text-text-secondary tabular-nums">
                        {formatCompletedDate(selectedStamp.completedDate)}
                      </span>
                    </div>
                    <h3 className="typo-heading-sm text-text-primary">
                      {selectedStamp.title}
                    </h3>
                    <p className="typo-body-sm text-text-secondary">
                      {selectedStamp.author}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <span className="border-border-default bg-bg-base typo-label-sm text-text-primary rounded-lg border px-2.5 py-1 tabular-nums">
                      {formatNumber(selectedStamp.pages)}km
                    </span>
                    {selectedStamp.stayDays !== null ? (
                      <span className="border-border-default bg-bg-base typo-label-sm text-text-primary rounded-lg border px-2.5 py-1 tabular-nums">
                        {selectedStamp.stayDays}일
                      </span>
                    ) : null}
                    {selectedStamp.rating !== null ? (
                      <span className="border-border-default bg-bg-base typo-label-sm text-text-primary inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 tabular-nums">
                        <Star className="fill-accent-yellow text-accent-yellow size-3.5" />
                        {selectedStamp.rating}
                      </span>
                    ) : null}
                  </div>
                </div>

                {selectedStamp.badges.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {selectedStamp.badges.map((badge) => (
                      <span
                        key={badge.code}
                        className="bg-accent-indigo/12 text-accent-indigo typo-caption rounded-full px-2.5 py-0.5 font-medium"
                      >
                        {badge.label}
                      </span>
                    ))}
                  </div>
                ) : null}

                {noteExcerpt ? (
                  <blockquote className="border-accent-indigo/50 bg-bg-base/70 typo-body-sm text-text-secondary mt-4 rounded-r-lg border-l-2 px-3.5 py-2.5">
                    {noteExcerpt}
                  </blockquote>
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
              return (
                <button
                  key={visa.id}
                  type="button"
                  onClick={() => setSelectedVisaId(visa.id)}
                  aria-pressed={selected}
                  className={`flex cursor-pointer flex-col justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    visa.unlocked
                      ? "border-accent-indigo/45 bg-accent-indigo/8"
                      : "border-border-hover bg-bg-surface border-dashed"
                  } ${selected ? "ring-accent-indigo ring-2" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="typo-label-sm text-text-primary">
                      {visa.name}
                    </span>
                    {visa.unlocked ? (
                      <span className="bg-accent-indigo inline-flex size-5 shrink-0 items-center justify-center rounded-full text-white">
                        <Check className="size-3" />
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <p className="typo-caption text-text-secondary tabular-nums">
                      {formatNumber(visa.current)} / {formatNumber(visa.goal)}
                      {visa.unit}
                    </p>
                    {!visa.unlocked ? (
                      <div className="bg-bg-surface-subtitle h-1.5 w-full overflow-hidden rounded-full">
                        <div
                          className="bg-accent-indigo h-full rounded-full"
                          style={{ width: `${visa.progressPercent}%` }}
                        />
                      </div>
                    ) : (
                      <span className="text-accent-indigo text-[11px] font-semibold">
                        달성
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedVisa ? (
            <article className="border-border-default bg-bg-surface rounded-2xl border p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="typo-heading-sm text-text-primary">
                    {selectedVisa.name}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      selectedVisa.unlocked
                        ? "bg-accent-indigo/15 text-accent-indigo"
                        : "bg-bg-surface-subtitle text-text-secondary"
                    }`}
                  >
                    {selectedVisa.unlocked ? "달성" : "진행 중"}
                  </span>
                </div>
                <span className="typo-label-md text-text-primary tabular-nums">
                  {formatNumber(selectedVisa.current)} /{" "}
                  {formatNumber(selectedVisa.goal)}
                  {selectedVisa.unit} ({selectedVisa.progressPercent}%)
                </span>
              </div>

              <p className="typo-body-sm text-text-secondary mt-2">
                {selectedVisa.conditionText}
              </p>

              <div className="bg-bg-surface-subtitle mt-3 h-2 w-full overflow-hidden rounded-full">
                <div
                  className="bg-accent-indigo h-full rounded-full transition-all"
                  style={{ width: `${selectedVisa.progressPercent}%` }}
                />
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
