import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BookMarked,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";

import StateFallback from "@/components/StateFallback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import { cn } from "@/lib/utils";
import {
  buildKakaoMapUrl,
  fetchNearbyLibraries,
  formatDistance,
  type NearbyLibraryItem,
} from "../api/nearbyLibraryApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import type { UserCoordinates } from "../hooks/useNearbyLibraryPreference";
import type { SearchBook } from "../lib/types";

const PAGE_SIZE = 5;

type RadiusOption = {
  label: string;
  value: number | null;
};

const RADIUS_OPTIONS: readonly RadiusOption[] = [
  { label: "3km", value: 3 },
  { label: "5km", value: 5 },
  { label: "10km", value: 10 },
  { label: "시·도 전체", value: null },
];

interface NearbyLibraryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: SearchBook;
  isbn13: string;
  altIsbns: string[];
  coords: UserCoordinates;
}

export default function NearbyLibraryModal({
  open,
  onOpenChange,
  book,
  isbn13,
  altIsbns,
  coords,
}: NearbyLibraryModalProps) {
  const [radiusKm, setRadiusKm] = useState<number | null>(5);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [keyword, setKeyword] = useState("");
  const debouncedKeyword = useDebouncedValue(keyword.trim(), 300);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const altIsbnsKey = altIsbns.join(",");
  const thumbnailSrc = toDirectThumbnailSrc(book.image);

  const {
    data,
    isLoading,
    isError,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: [
      "nearbyLibrariesModal",
      isbn13,
      altIsbnsKey,
      coords.lat.toFixed(2),
      coords.lng.toFixed(2),
      radiusKm ?? "all",
      debouncedKeyword,
    ],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      fetchNearbyLibraries({
        isbn13,
        altIsbns: altIsbns.length > 0 ? altIsbns : undefined,
        lat: coords.lat,
        lng: coords.lng,
        limit: PAGE_SIZE,
        offset: pageParam,
        radiusKm: radiusKm ?? undefined,
        keyword: debouncedKeyword || undefined,
        signal,
      }),
    getNextPageParam: (lastPage, allPages) => {
      if (!lastPage.hasMore) return undefined;
      const loadedCount = allPages.reduce(
        (sum, page) => sum + page.libraries.length,
        0,
      );
      return loadedCount;
    },
    enabled: open && Boolean(isbn13),
    staleTime: 30 * 60 * 1000,
  });

  // 5곳씩 무한 스크롤 관찰자
  useEffect(() => {
    if (!open || !hasNextPage || isFetchingNextPage) return;
    const sentinel = sentinelRef.current;
    const root = scrollContainerRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchNextPage();
        }
      },
      {
        root: root ?? undefined,
        rootMargin: "120px",
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const firstPage = data?.pages[0];
  const allLibraries = useMemo<NearbyLibraryItem[]>(() => {
    if (!data?.pages) return [];
    const seen = new Set<string>();
    const list: NearbyLibraryItem[] = [];
    for (const page of data.pages) {
      for (const lib of page.libraries) {
        if (seen.has(lib.libCode)) continue;
        seen.add(lib.libCode);
        list.push(lib);
      }
    }
    return list;
  }, [data]);

  const visibleLibraries = useMemo(
    () =>
      availableOnly
        ? allLibraries.filter((lib) => lib.loanAvailable === true)
        : allLibraries,
    [allLibraries, availableOnly],
  );

  const totalCount = firstPage?.totalCount ?? allLibraries.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:h-auto sm:max-h-[85dvh] sm:max-w-2xl sm:rounded-2xl sm:border"
      >
        {/* 상단 고정 헤더 */}
        <DialogHeader className="border-divider shrink-0 border-b px-4 py-3.5 text-left sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {thumbnailSrc ? (
                <img
                  src={thumbnailSrc}
                  alt={book.title}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    fallbackToProxiedThumbnail(event.currentTarget, book.image);
                  }}
                  className="bg-bg-surface-subtitle border-border-default h-12 w-9 shrink-0 rounded border object-cover"
                />
              ) : null}
              <div className="min-w-0">
                <DialogTitle className="typo-label-md text-text-primary line-clamp-1 font-semibold">
                  {book.title}
                </DialogTitle>
                <DialogDescription className="typo-caption text-text-secondary mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1">
                    <MapPin
                      className="text-accent-indigo size-3 shrink-0"
                      aria-hidden="true"
                    />
                    {firstPage?.regionLabel ?? "근처 도서관 소장 여부"}
                  </span>
                  {!isLoading && !isError ? (
                    <span className="text-text-tertiary tabular-nums">
                      · 총 {totalCount}곳
                    </span>
                  ) : null}
                </DialogDescription>
              </div>
            </div>

            <Button
              type="button"
              variant="iconGhost"
              size="icon"
              aria-label="전체 보기 닫기"
              onClick={() => onOpenChange(false)}
              className="size-9 shrink-0 rounded-full"
            >
              <X className="size-4" />
            </Button>
          </div>
        </DialogHeader>

        {/* Sticky 필터 바 */}
        <div className="border-divider bg-bg-surface shrink-0 space-y-2.5 border-b px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="검색 반경 선택"
              className="flex flex-wrap items-center gap-1.5"
            >
              {RADIUS_OPTIONS.map((opt) => {
                const selected = radiusKm === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRadiusKm(opt.value)}
                    className={cn(
                      "typo-caption cursor-pointer rounded-full border px-2.5 py-1 transition-colors focus-visible:outline-none",
                      selected
                        ? "border-accent-indigo bg-accent-indigo/15 text-accent-indigo font-medium"
                        : "border-border-default bg-bg-elevated text-text-secondary hover:text-text-primary",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={availableOnly}
              onClick={() => setAvailableOnly((prev) => !prev)}
              className={cn(
                "typo-caption inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors focus-visible:outline-none",
                availableOnly
                  ? "border-accent-green bg-accent-green/15 text-accent-green font-medium"
                  : "border-border-default bg-bg-elevated text-text-secondary hover:text-text-primary",
              )}
            >
              대출 가능만
            </button>
          </div>

          <div className="relative">
            <Search
              className="text-text-tertiary pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="도서관 이름 또는 지역으로 찾기 (예: 서수원, 호매실)"
              aria-label="도서관 이름 검색"
              className="h-9 pr-8 pl-8 text-sm"
            />
            {keyword ? (
              <button
                type="button"
                aria-label="검색어 지우기"
                onClick={() => setKeyword("")}
                className="text-text-tertiary hover:text-text-primary absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* 스크롤 리스트 영역 */}
        <div
          ref={scrollContainerRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5"
        >
          {isLoading ? (
            <div className="space-y-2.5" role="status" aria-live="polite">
              {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
                <div
                  key={idx}
                  className="border-border-skeleton bg-bg-surface h-24 animate-pulse rounded-xl border p-3"
                />
              ))}
            </div>
          ) : isError ? (
            <StateFallback
              variant="plain"
              tone="danger"
              role="alert"
              icon={AlertCircle}
              title={
                error instanceof Error
                  ? error.message
                  : "도서관 목록을 불러오지 못했습니다."
              }
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void refetch()}
                >
                  다시 시도
                </Button>
              }
              className="py-12"
            />
          ) : visibleLibraries.length === 0 ? (
            <StateFallback
              variant="plain"
              icon={Building2}
              title={
                availableOnly && allLibraries.length > 0
                  ? "현재 불러온 도서관 중 대출 가능한 곳이 없습니다."
                  : "조건에 맞는 소장 도서관이 없습니다."
              }
              description={
                radiusKm !== null
                  ? "검색 반경을 넓히거나 '시·도 전체'를 선택해 보세요."
                  : undefined
              }
              action={
                availableOnly && hasNextPage ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void fetchNextPage()}
                    disabled={isFetchingNextPage}
                  >
                    다음 5곳 더 확인
                  </Button>
                ) : null
              }
              className="py-12"
            />
          ) : (
            <div className="space-y-2.5">
              <ul className="space-y-2.5">
                {visibleLibraries.map((lib) => {
                  const mapUrl = buildKakaoMapUrl(
                    lib.libName,
                    lib.latitude,
                    lib.longitude,
                  );
                  const hoursMeta = [
                    lib.operatingTime?.trim() &&
                    lib.operatingTime.trim() !== "-"
                      ? lib.operatingTime.trim()
                      : null,
                    lib.closed?.trim() ? `휴관 ${lib.closed.trim()}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const hasShelfInfo = Boolean(
                    lib.shelfLocation || lib.callNumber,
                  );

                  return (
                    <li
                      key={lib.libCode}
                      className="border-border-default bg-bg-elevated rounded-xl border px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="typo-label-md text-text-primary min-w-0 truncate font-medium">
                            {lib.libName}
                          </span>
                          {lib.isAlternateEdition ? (
                            <Badge
                              variant="outline"
                              className="shrink-0 px-1.5 py-0 text-[10px]"
                            >
                              다른 판본
                            </Badge>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="typo-caption text-text-secondary inline-flex items-center gap-0.5 tabular-nums">
                            <Navigation className="size-3" aria-hidden="true" />
                            {formatDistance(lib.distanceMeters)}
                          </span>
                          {lib.loanAvailable === true ? (
                            <Badge variant="completed" className="text-[11px]">
                              대출 가능
                            </Badge>
                          ) : lib.loanAvailable === false ? (
                            <Badge variant="secondary" className="text-[11px]">
                              대출 중
                            </Badge>
                          ) : (
                            <Badge variant="reading" className="text-[11px]">
                              소장
                            </Badge>
                          )}
                        </div>
                      </div>

                      {hasShelfInfo ? (
                        <div className="typo-caption text-text-secondary mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          {lib.shelfLocation ? (
                            <span>
                              자료위치:{" "}
                              <strong className="text-text-primary font-medium">
                                {lib.shelfLocation}
                              </strong>
                            </span>
                          ) : null}
                          {lib.callNumber ? (
                            <span className="inline-flex items-center gap-1">
                              <BookMarked
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              청구기호:{" "}
                              <strong className="text-text-primary font-medium">
                                {lib.callNumber}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="typo-caption text-text-secondary mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 flex-1 truncate">
                          {lib.address || "주소 정보 없음"}
                        </span>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {lib.homepage ? (
                            <a
                              href={lib.homepage}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${lib.libName} 홈페이지`}
                              className="border-border-default text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors"
                            >
                              <Globe className="size-3" aria-hidden="true" />
                              홈페이지
                            </a>
                          ) : null}
                          {mapUrl ? (
                            <a
                              href={mapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${lib.libName} 지도 보기`}
                              className="border-border-default text-accent-indigo hover:bg-bg-surface-hover inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors"
                            >
                              지도
                              <ExternalLink
                                className="size-3"
                                aria-hidden="true"
                              />
                            </a>
                          ) : null}
                        </div>
                      </div>

                      {hoursMeta ? (
                        <p
                          title={hoursMeta}
                          className="typo-caption text-text-tertiary mt-1 flex min-w-0 items-center gap-1 text-[11px]"
                        >
                          <Clock
                            className="size-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{hoursMeta}</span>
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              {/* 무한 스크롤 센티넬 */}
              {hasNextPage ? (
                <div
                  ref={sentinelRef}
                  className="flex items-center justify-center py-3"
                >
                  {isFetchingNextPage ? (
                    <span className="typo-caption text-text-secondary inline-flex items-center gap-1.5">
                      <Loader2
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      근처 도서관 5곳을 더 불러오는 중...
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void fetchNextPage()}
                      className="text-text-secondary text-xs"
                    >
                      5곳 더 보기
                    </Button>
                  )}
                </div>
              ) : (
                <p className="typo-caption text-text-tertiary py-2 text-center text-[11px]">
                  {firstPage?.asOf ?? "대출 가능 여부는 전일 기준입니다."}
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
