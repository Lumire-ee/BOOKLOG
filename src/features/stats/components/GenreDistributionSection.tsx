import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { fetchBookGenresByIsbns } from "@/features/discover/api/discoverApi";
import { cn } from "@/lib/utils";
import {
  getKdcGenreLabel,
  inferFallbackGenreFromTitle,
  normalizeKdcMajorCode,
} from "@/shared/constants/kdcGenres";
import type { UserBookWithInfo } from "@/shared/types/db";

type GenreDistributionSectionProps = {
  userBooks: UserBookWithInfo[];
};

type GenreDistributionItem = {
  kdcCode: string;
  genre: string;
  count: number;
  percentage: number;
};

function extractIsbn13(rawIsbn?: string | null): string {
  if (!rawIsbn) return "";
  const tokens = rawIsbn
    .split(/[\s,;]+/)
    .map((token) => token.replace(/[^0-9Xx]/g, ""))
    .filter(Boolean);
  return tokens.find((token) => /^\d{13}$/.test(token)) ?? "";
}

export default function GenreDistributionSection({
  userBooks,
}: GenreDistributionSectionProps) {
  const uniqueIsbns = useMemo(() => {
    const isbnSet = new Set<string>();
    for (const item of userBooks) {
      if (item.book.genre?.trim()) continue;
      const isbn13 = extractIsbn13(item.book.isbn);
      if (isbn13) {
        isbnSet.add(isbn13);
      }
    }
    return Array.from(isbnSet).sort();
  }, [userBooks]);

  const isbnKey = uniqueIsbns.join(",");

  const { data: genreLookup } = useQuery({
    queryKey: ["bookGenres", isbnKey],
    queryFn: ({ signal }) => fetchBookGenresByIsbns(uniqueIsbns, signal),
    enabled: uniqueIsbns.length > 0,
    staleTime: 5 * 60_000,
    retry: 0,
  });

  const { items, hasFallback, isDemoMode } = useMemo(() => {
    const counts = new Map<string, { kdcCode: string; genre: string; count: number }>();
    const genresMap = genreLookup?.genres ?? {};
    let fallbackCount = 0;

    for (const userBook of userBooks) {
      const savedGenre = userBook.book.genre?.trim();
      const savedKdcCode = userBook.book.kdc_code?.trim();
      const isbn13 = extractIsbn13(userBook.book.isbn);
      const apiEntry = isbn13 ? genresMap[isbn13] : undefined;

      let resolvedCode = "";
      let resolvedGenre = "";

      if (savedGenre) {
        resolvedCode = normalizeKdcMajorCode(savedKdcCode);
        resolvedGenre = savedGenre;
      } else if (apiEntry && (apiEntry.genre?.trim() || apiEntry.kdcCode?.trim())) {
        resolvedCode = normalizeKdcMajorCode(apiEntry.kdcCode);
        resolvedGenre =
          apiEntry.genre?.trim() || getKdcGenreLabel(apiEntry.kdcCode);
      } else if (savedKdcCode) {
        resolvedCode = normalizeKdcMajorCode(savedKdcCode);
        resolvedGenre = getKdcGenreLabel(savedKdcCode);
      } else {
        const fallback = inferFallbackGenreFromTitle(userBook.book.title);
        resolvedCode = fallback.kdcCode;
        resolvedGenre = fallback.genre;
        fallbackCount += 1;
      }

      const mapKey = resolvedGenre || "기타";
      const prev = counts.get(mapKey);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(mapKey, {
          kdcCode: resolvedCode,
          genre: mapKey,
          count: 1,
        });
      }
    }

    const total = userBooks.length;
    const sorted: GenreDistributionItem[] = Array.from(counts.values())
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.kdcCode.localeCompare(b.kdcCode);
      })
      .map((entry) => ({
        ...entry,
        percentage: total > 0 ? Math.round((entry.count / total) * 100) : 0,
      }));

    return {
      items: sorted,
      hasFallback: fallbackCount > 0,
      isDemoMode: uniqueIsbns.length > 0 && genreLookup?.mode === "demo",
    };
  }, [genreLookup, uniqueIsbns.length, userBooks]);

  const totalBooks = userBooks.length;
  const chartSummary = items
    .map((item) => `${item.genre} ${item.count}권(${item.percentage}%)`)
    .join(", ");

  return (
    <article className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="typo-heading-sm text-text-primary">장르 분포</h2>
          <p className="typo-caption text-text-secondary mt-1">
            내 서재 도서의 KDC 대분류 기준 분포 (총 {totalBooks}권)
          </p>
        </div>

        {totalBooks > 0 && (isDemoMode || hasFallback) ? (
          <Badge variant="outline" className="text-text-secondary">
            {isDemoMode ? "승인 대기 · 추정 포함" : "제목 추정 포함"}
          </Badge>
        ) : null}
      </div>

      {totalBooks === 0 ? (
        <div className="typo-body-sm text-text-secondary flex h-48 items-center justify-center">
          등록된 책이 없어 장르 분포를 표시할 수 없습니다.
        </div>
      ) : (
        <>
          <p className="sr-only">장르 분포: {chartSummary}</p>
          <ul className="mt-5 space-y-3.5">
            {items.map((item, index) => {
              const widthPercent =
                totalBooks > 0 ? (item.count / totalBooks) * 100 : 0;
              const isTop = index === 0;

              return (
                <li key={item.genre} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "typo-label-sm truncate",
                          isTop
                            ? "text-text-primary font-semibold"
                            : "text-text-primary",
                        )}
                      >
                        {item.genre}
                      </span>
                      {item.kdcCode ? (
                        <span className="typo-caption text-text-tertiary">
                          KDC {item.kdcCode}00
                        </span>
                      ) : null}
                    </div>
                    <span className="typo-caption text-text-secondary shrink-0 tabular-nums">
                      {item.count}권 · {item.percentage}%
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label={`${item.genre} 비율`}
                    aria-valuenow={item.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="bg-bg-surface-hover h-2.5 w-full overflow-hidden rounded-full"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isTop ? "bg-accent-indigo" : "bg-accent-indigo/65",
                      )}
                      style={{ width: `${Math.max(widthPercent, 2)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </article>
  );
}
