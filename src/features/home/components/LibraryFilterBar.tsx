import { RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type {
  LibraryDatePeriod,
  LibraryFilterState,
  LibrarySortOrder,
  LibraryStatusFilter,
} from "@/features/home/lib/libraryFilter";

type LibraryFilterBarProps = {
  filter: LibraryFilterState;
  statusCounts: Record<LibraryStatusFilter, number>;
  filteredCount: number;
  hasActiveFilter: boolean;
  onStatusChange: (status: LibraryStatusFilter) => void;
  onPeriodChange: (period: LibraryDatePeriod) => void;
  onSortChange: (sort: LibrarySortOrder) => void;
  onKeywordChange: (keyword: string) => void;
  onReset: () => void;
};

const STATUS_CHIPS: ReadonlyArray<{
  value: LibraryStatusFilter;
  label: string;
  dotClass?: string;
}> = [
  { value: "all", label: "전체" },
  { value: "to_read", label: "읽기 전", dotClass: "bg-accent-indigo" },
  { value: "completed", label: "완독", dotClass: "bg-accent-green" },
  { value: "quit", label: "중단", dotClass: "bg-accent-orange" },
];

export default function LibraryFilterBar({
  filter,
  statusCounts,
  filteredCount,
  hasActiveFilter,
  onStatusChange,
  onPeriodChange,
  onSortChange,
  onKeywordChange,
  onReset,
}: LibraryFilterBarProps) {
  return (
    <div className="space-y-2.5">
      {/* 1행: 상태 필터 칩 + 등록 기간 / 정렬 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="독서 진행 상태 필터"
          className="flex flex-wrap items-center gap-1.5"
        >
          {STATUS_CHIPS.map((chip) => {
            const isActive = filter.status === chip.value;
            const count = statusCounts[chip.value];

            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onStatusChange(chip.value)}
                className={cn(
                  "typo-label-sm inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 transition-[background-color,color,transform] outline-none active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring/50 sm:min-h-8",
                  isActive
                    ? "bg-action-primary text-text-inverse border-transparent"
                    : "border-border-default bg-bg-base text-text-primary hover:bg-bg-surface-hover",
                )}
              >
                {chip.dotClass ? (
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 rounded-full", chip.dotClass)}
                  />
                ) : null}
                <span>{chip.label}</span>
                <span
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    isActive ? "opacity-80" : "text-text-secondary",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Select
            name="libraryPeriod"
            value={filter.period}
            onValueChange={(value) =>
              onPeriodChange(value as LibraryDatePeriod)
            }
          >
            <SelectTrigger
              aria-label="등록 기간 필터"
              size="sm"
              className="typo-label-sm border-border-default bg-bg-base text-text-primary h-8 w-auto min-w-[6.5rem] rounded-lg border px-2.5"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="typo-label-sm">
                전체 기간
              </SelectItem>
              <SelectItem value="7d" className="typo-label-sm">
                최근 7일
              </SelectItem>
              <SelectItem value="30d" className="typo-label-sm">
                최근 30일
              </SelectItem>
              <SelectItem value="this_year" className="typo-label-sm">
                올해 등록
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            name="librarySort"
            value={filter.sort}
            onValueChange={(value) => onSortChange(value as LibrarySortOrder)}
          >
            <SelectTrigger
              aria-label="정렬 기준"
              size="sm"
              className="typo-label-sm border-border-default bg-bg-base text-text-primary h-8 w-auto min-w-[7rem] rounded-lg border px-2.5"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest" className="typo-label-sm">
                최신 등록순
              </SelectItem>
              <SelectItem value="oldest" className="typo-label-sm">
                오래된 순
              </SelectItem>
              <SelectItem value="rating_desc" className="typo-label-sm">
                별점 높은순
              </SelectItem>
              <SelectItem value="rating_asc" className="typo-label-sm">
                별점 낮은순
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 2행: 서재 내 빠른 검색 + 결과 수 / 초기화 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:max-w-xs">
          <Label htmlFor="library-quick-search" className="sr-only">
            서재 내 제목 또는 저자 검색
          </Label>
          <Search
            aria-hidden="true"
            className="text-text-secondary pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
          />
          <Input
            id="library-quick-search"
            name="librarySearch"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={filter.keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            placeholder="서재 내 제목·저자 검색"
            className="border-border-default bg-bg-base dark:bg-bg-base h-9 rounded-lg pr-8 pl-8 text-base sm:h-8 [@media(hover:hover)_and_(pointer:fine)]:text-xs"
          />
          {filter.keyword ? (
            <button
              type="button"
              aria-label="서재 검색어 지우기"
              onClick={() => onKeywordChange("")}
              className="text-text-secondary hover:text-text-primary absolute top-1/2 right-1 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="typo-caption text-text-secondary tabular-nums">
            총 {filteredCount}권
          </span>
          {hasActiveFilter ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="text-text-secondary hover:text-text-primary h-8 gap-1 px-2 text-xs sm:h-7"
            >
              <RotateCcw className="size-3" />
              초기화
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
