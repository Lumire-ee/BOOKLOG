import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CloudUpload,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import StateFallback from "@/components/StateFallback";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  backfillAdminBookPageCounts,
  fetchAdminBooks,
  isAdminForbiddenError,
  syncAdminBookThumbnail,
  updateAdminBook,
  type AdminBookFilter,
  type AdminBookItem,
  type AdminBookPatch,
} from "@/features/admin/api/adminApi";
import {
  KDC_GENRES,
  normalizeKdcMajorCode,
} from "@/shared/constants/kdcGenres";

const FILTER_OPTIONS: ReadonlyArray<{
  value: AdminBookFilter;
  label: string;
}> = [
  { value: "all", label: "전체" },
  { value: "external_thumb", label: "외부 표지" },
  { value: "missing_meta", label: "메타 누락" },
];

const UNSET_KDC_VALUE = "__unset__";

function resolveInitialKdcCode(book: AdminBookItem): string {
  const fromCode = normalizeKdcMajorCode(book.kdc_code);
  if (fromCode) return fromCode;
  if (book.genre) {
    const matched = KDC_GENRES.find((item) => item.label === book.genre);
    if (matched) return matched.code;
  }
  return UNSET_KDC_VALUE;
}

type AdminBookRowProps = {
  book: AdminBookItem;
  hasExtendedColumns: boolean;
  onUpdated: () => void;
};

function AdminBookRow({
  book,
  hasExtendedColumns,
  onUpdated,
}: AdminBookRowProps) {
  const initialKdc = resolveInitialKdcCode(book);
  const initialPageCount =
    book.page_count !== null && book.page_count !== undefined
      ? String(book.page_count)
      : "";

  const [selectedKdc, setSelectedKdc] = useState<string>(initialKdc);
  const [pageCountInput, setPageCountInput] =
    useState<string>(initialPageCount);

  const updateMutation = useMutation({
    mutationFn: (patch: AdminBookPatch) => updateAdminBook(book.id, patch),
    onSuccess: () => {
      toast.success(`"${book.title}" 정보를 저장했습니다.`);
      onUpdated();
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "도서 정보 저장에 실패했습니다.",
      );
    },
  });

  const syncThumbMutation = useMutation({
    mutationFn: () => syncAdminBookThumbnail(book.id),
    onSuccess: () => {
      toast.success(`"${book.title}" 표지를 Storage로 동기화했습니다.`);
      onUpdated();
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "표지 동기화에 실패했습니다.",
      );
    },
  });

  const hasChanges =
    selectedKdc !== initialKdc || pageCountInput.trim() !== initialPageCount;

  function handleSave() {
    const patch: AdminBookPatch = {};
    const trimmedPage = pageCountInput.trim();

    if (trimmedPage !== initialPageCount) {
      if (trimmedPage === "") {
        patch.page_count = null;
      } else {
        const parsed = Number(trimmedPage);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 20000) {
          toast.error("페이지 수는 0 이상 20,000 이하의 정수로 입력해 주세요.");
          return;
        }
        patch.page_count = parsed;
      }
    }

    if (hasExtendedColumns && selectedKdc !== initialKdc) {
      if (selectedKdc === UNSET_KDC_VALUE) {
        patch.kdc_code = null;
        patch.genre = null;
      } else {
        const matched = KDC_GENRES.find((item) => item.code === selectedKdc);
        patch.kdc_code = selectedKdc;
        patch.genre = matched?.label ?? null;
      }
    }

    if (Object.keys(patch).length === 0) return;
    updateMutation.mutate(patch);
  }

  const canSyncThumbnail = !book.isStorageThumbnail && Boolean(book.thumbnail);

  return (
    <article className="border-border-default bg-bg-surface rounded-xl border p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {book.thumbnail ? (
            <img
              src={book.thumbnail}
              alt={`${book.title} 표지`}
              loading="lazy"
              className="border-border-default bg-bg-elevated h-16 w-12 shrink-0 rounded-md border object-cover"
            />
          ) : (
            <div className="border-border-default bg-bg-surface-hover text-text-tertiary flex h-16 w-12 shrink-0 items-center justify-center rounded-md border">
              <BookOpen className="size-4" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="typo-label-md text-text-primary truncate">
                {book.title}
              </h3>
              {book.isStorageThumbnail ? (
                <Badge variant="completed">Storage</Badge>
              ) : book.thumbnail ? (
                <Badge variant="quit">외부 표지</Badge>
              ) : (
                <Badge variant="secondary">표지 없음</Badge>
              )}
            </div>

            <p className="typo-caption text-text-secondary mt-0.5 truncate">
              {[book.author || "저자 미상", book.publisher]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="typo-caption text-text-tertiary mt-0.5 break-all">
              ISBN: {book.isbn || "-"}
            </p>

            {canSyncThumbnail && (
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={syncThumbMutation.isPending}
                  onClick={() => syncThumbMutation.mutate()}
                >
                  <CloudUpload className="size-3.5" />
                  {syncThumbMutation.isPending
                    ? "동기화 중..."
                    : "Storage 동기화"}
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2 sm:w-auto sm:shrink-0">
          <div className="min-w-[128px] flex-1 sm:flex-none">
            <label
              htmlFor={`genre-${book.id}`}
              className="typo-caption text-text-secondary mb-1 block"
            >
              장르 (KDC)
            </label>
            <Select
              value={selectedKdc}
              onValueChange={setSelectedKdc}
              disabled={!hasExtendedColumns || updateMutation.isPending}
            >
              <SelectTrigger
                id={`genre-${book.id}`}
                size="sm"
                className="border-border-default bg-bg-elevated w-full border"
              >
                <SelectValue placeholder="장르 선택" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNSET_KDC_VALUE}>미지정</SelectItem>
                {KDC_GENRES.map((genre) => (
                  <SelectItem key={genre.code} value={genre.code}>
                    {genre.code} · {genre.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-24">
            <label
              htmlFor={`page-${book.id}`}
              className="typo-caption text-text-secondary mb-1 block"
            >
              페이지 수
            </label>
            <Input
              id={`page-${book.id}`}
              type="number"
              min={0}
              max={20000}
              inputMode="numeric"
              placeholder="예: 320"
              value={pageCountInput}
              onChange={(e) => setPageCountInput(e.target.value)}
              disabled={updateMutation.isPending}
              className="bg-bg-elevated h-8 text-sm"
            />
          </div>

          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!hasChanges || updateMutation.isPending}
            onClick={handleSave}
          >
            <Save className="size-3.5" />
            {updateMutation.isPending ? "저장 중" : "저장"}
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function AdminBooksTab() {
  const [filter, setFilter] = useState<AdminBookFilter>("all");
  const queryClient = useQueryClient();

  const booksQuery = useQuery({
    queryKey: ["admin", "books", filter],
    queryFn: () => fetchAdminBooks(filter, 30),
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  function handleBookUpdated() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "books"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "logs"] });
  }

  const backfillMutation = useMutation({
    mutationFn: () => backfillAdminBookPageCounts(20),
    onSuccess: (data) => {
      if (data.processed === 0) {
        toast.info("총 페이지가 비어 있는 도서가 없습니다.");
        return;
      }
      if (data.updated > 0) {
        toast.success(
          `${data.processed}권 중 ${data.updated}권의 총 페이지를 채웠습니다.`,
        );
      } else {
        toast.info(
          `${data.processed}권을 조회했으나 외부에서 페이지 정보를 찾지 못했습니다.`,
        );
      }
      handleBookUpdated();
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "누락 페이지 자동 채우기에 실패했습니다.",
      );
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="도서 품질 필터"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => setFilter(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => backfillMutation.mutate()}
            disabled={backfillMutation.isPending}
          >
            <Sparkles className="size-3.5" />
            {backfillMutation.isPending
              ? "페이지 채우는 중..."
              : "누락 페이지 자동 채우기"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void booksQuery.refetch()}
            disabled={booksQuery.isFetching}
          >
            <RefreshCw className={"size-3.5"} />
            새로고침
          </Button>
        </div>
      </div>

      {booksQuery.data && !booksQuery.data.hasExtendedColumns && (
        <div className="border-border-default bg-bg-elevated rounded-xl border px-4 py-3">
          <p className="typo-caption text-text-secondary">
            현재 데이터베이스에 확장 메타 컬럼(`kdc_code`, `genre`,
            `description`)이 없어 장르 편집이 비활성화되어 있습니다. 페이지 수
            수정과 표지 Storage 동기화는 정상적으로 사용할 수 있습니다.
          </p>
        </div>
      )}

      {booksQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="border-border-skeleton bg-bg-surface h-28 animate-pulse rounded-xl border p-4"
            />
          ))}
        </div>
      ) : booksQuery.isError || !booksQuery.data ? (
        <StateFallback
          variant="card"
          tone="danger"
          role="alert"
          icon={AlertCircle}
          title="도서 목록을 불러오지 못했습니다."
          description={
            booksQuery.error instanceof Error
              ? booksQuery.error.message
              : "잠시 후 다시 시도해 주세요."
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void booksQuery.refetch()}
            >
              <RefreshCw className="size-3.5" />
              다시 시도
            </Button>
          }
        />
      ) : booksQuery.data.items.length === 0 ? (
        <StateFallback
          variant="card"
          icon={CheckCircle2}
          title="조건에 해당하는 도서가 없습니다."
          description="모든 도서 메타데이터와 표지가 양호한 상태입니다."
        />
      ) : (
        <div className="space-y-3">
          {booksQuery.data.items.map((book) => (
            <AdminBookRow
              key={`${book.id}-${book.kdc_code ?? ""}-${book.genre ?? ""}-${book.page_count ?? ""}-${book.isStorageThumbnail ? "s" : "e"}`}
              book={book}
              hasExtendedColumns={booksQuery.data.hasExtendedColumns}
              onUpdated={handleBookUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
