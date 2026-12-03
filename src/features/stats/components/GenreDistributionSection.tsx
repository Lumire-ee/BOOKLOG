import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PieChart as PieChartIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import StateFallback from "@/components/StateFallback";

import { fetchBookGenresByIsbns } from "@/features/discover/api/discoverApi";
import { cn } from "@/lib/utils";
import {
  getKdcGenreLabel,
  inferFallbackGenreFromTitle,
  normalizeKdcMajorCode,
} from "@/shared/constants/kdcGenres";
import type { UserBookWithInfo } from "@/shared/types/db";

const GENRE_DONUT_COLORS = [
  "var(--color-accent-indigo)",
  "var(--color-accent-blue)",
  "var(--color-accent-green)",
  "var(--color-accent-orange)",
  "var(--color-accent-yellow)",
  "var(--color-accent-red)",
  "color-mix(in srgb, var(--color-accent-indigo) 55%, var(--color-bg-surface))",
  "color-mix(in srgb, var(--color-accent-blue) 55%, var(--color-bg-surface))",
  "var(--color-gray-1)",
  "var(--color-gray-2)",
] as const;

type GenreDistributionSectionProps = {
  userBooks: UserBookWithInfo[];
};

type GenreDistributionItem = {
  kdcCode: string;
  genre: string;
  count: number;
  percentage: number;
  color: string;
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
  const [activeGenre, setActiveGenre] = useState<string | null>(null);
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

  const items = useMemo(() => {
    const counts = new Map<
      string,
      { kdcCode: string; genre: string; count: number }
    >();
    const genresMap = genreLookup?.genres ?? {};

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
      } else if (
        apiEntry &&
        (apiEntry.genre?.trim() || apiEntry.kdcCode?.trim())
      ) {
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
      .map((entry, index) => ({
        ...entry,
        percentage: total > 0 ? Math.round((entry.count / total) * 100) : 0,
        color: GENRE_DONUT_COLORS[index % GENRE_DONUT_COLORS.length],
      }));

    return sorted;
  }, [genreLookup, userBooks]);

  const totalBooks = userBooks.length;
  const topGenre = items[0] ?? null;
  const focusedItem =
    (activeGenre ? items.find((item) => item.genre === activeGenre) : null) ??
    topGenre;
  const isShowingHovered = Boolean(activeGenre && focusedItem);
  const chartSummary = items
    .map((item) => `${item.genre} ${item.count}권(${item.percentage}%)`)
    .join(", ");

  return (
    <article className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
      <h2 className="typo-heading-sm text-text-primary">장르 분포</h2>

      {totalBooks === 0 ? (
        <StateFallback
          variant="plain"
          icon={PieChartIcon}
          title="등록된 책이 없어 장르 분포를 표시할 수 없습니다."
          className="h-48 py-0"
        />
      ) : (
        <>
          <p className="sr-only">장르 분포: {chartSummary}</p>
          <div className="mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-[minmax(220px,260px)_minmax(0,1fr)]">
            <div className="relative mx-auto h-56 w-56 sm:h-60 sm:w-60">
              {focusedItem ? (
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center px-7 text-center">
                  <span className="typo-caption text-text-tertiary flex items-center gap-1.5">
                    {isShowingHovered ? (
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full"
                        style={{ backgroundColor: focusedItem.color }}
                      />
                    ) : null}
                    {isShowingHovered ? `${focusedItem.count}권` : "최다 장르"}
                  </span>
                  <span className="typo-label-md text-text-primary mt-0.5 max-w-full truncate font-semibold">
                    {focusedItem.genre}
                  </span>
                  <span className="typo-caption text-text-secondary tabular-nums">
                    {isShowingHovered
                      ? `${focusedItem.percentage}%`
                      : `${focusedItem.count}권 · ${focusedItem.percentage}%`}
                  </span>
                </div>
              ) : null}

              <div className="relative z-10 h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={items}
                      dataKey="count"
                      nameKey="genre"
                      cx="50%"
                      cy="50%"
                      innerRadius="60%"
                      outerRadius="86%"
                      paddingAngle={items.length > 1 ? 2 : 0}
                      stroke="var(--color-bg-surface)"
                      strokeWidth={2}
                      isAnimationActive={false}
                      onMouseEnter={(_, index) => {
                        const target = items[index];
                        if (target) setActiveGenre(target.genre);
                      }}
                      onMouseLeave={() => setActiveGenre(null)}
                      onClick={(_, index) => {
                        const target = items[index];
                        if (!target) return;
                        setActiveGenre((prev) =>
                          prev === target.genre ? null : target.genre,
                        );
                      }}
                    >
                      {items.map((item) => {
                        const isDimmed =
                          activeGenre !== null && activeGenre !== item.genre;
                        return (
                          <Cell
                            key={item.genre}
                            fill={item.color}
                            fillOpacity={isDimmed ? 0.35 : 1}
                            style={{
                              transition: "fill-opacity 150ms ease",
                              cursor: "pointer",
                            }}
                          />
                        );
                      })}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {items.map((item, index) => {
                const isTop = index === 0;
                const isActive = activeGenre === item.genre;

                return (
                  <li
                    key={item.genre}
                    onMouseEnter={() => setActiveGenre(item.genre)}
                    onMouseLeave={() => setActiveGenre(null)}
                    onClick={() =>
                      setActiveGenre((prev) =>
                        prev === item.genre ? null : item.genre,
                      )
                    }
                    className={cn(
                      "border-border-default/70 flex cursor-default items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors duration-150",
                      isActive
                        ? "border-border-hover bg-bg-surface-hover"
                        : "hover:border-border-hover hover:bg-bg-surface-hover",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span
                        className={cn(
                          "typo-label-sm truncate",
                          isTop || isActive
                            ? "text-text-primary font-semibold"
                            : "text-text-primary",
                        )}
                      >
                        {item.genre}
                      </span>
                    </div>
                    <span className="typo-caption text-text-secondary shrink-0 tabular-nums">
                      {item.count}권 · {item.percentage}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </article>
  );
}
