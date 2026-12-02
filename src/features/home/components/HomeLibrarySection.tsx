import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, BookOpen, Check, Pencil, SearchX, Trash2 } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import type { LibraryFolder, UserBookWithInfo } from "@/shared/types/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import BookListRow from "@/features/books/components/BookListRow";
import HomeBookSectionSkeleton from "@/features/home/components/HomeBookSectionSkeleton";
import HomeRatingStars from "@/features/home/components/HomeRatingStars";
import LibraryCreateFolderDialog from "@/features/home/components/LibraryCreateFolderDialog";
import LibraryDeleteBooksDialog from "@/features/home/components/LibraryDeleteBooksDialog";
import LibraryDeleteFolderDialog from "@/features/home/components/LibraryDeleteFolderDialog";
import LibraryFilterBar from "@/features/home/components/LibraryFilterBar";
import LibraryFolderCard from "@/features/home/components/LibraryFolderCard";
import LibraryMoveBooksDialog from "@/features/home/components/LibraryMoveBooksDialog";
import LibraryRenameFolderDialog from "@/features/home/components/LibraryRenameFolderDialog";
import { useHomeLibraryMutations } from "@/features/home/hooks/useHomeLibraryMutations";
import { useInfiniteSlice } from "@/features/home/hooks/useInfiniteSlice";
import { useLibraryFolders } from "@/features/home/hooks/useLibraryFolders";
import { useLibraryMultiSelect } from "@/features/home/hooks/useLibraryMultiSelect";
import { STATUS_LABEL } from "@/features/home/lib/librarySectionConstants";
import {
  countLibraryBooksByStatus,
  filterAndSortLibraryBooks,
  filterByPeriodAndKeyword,
  hasActiveLibraryFilter,
  INITIAL_LIBRARY_FILTER,
  type LibraryFilterState,
} from "@/features/home/lib/libraryFilter";
import {
  deriveLibraryCollections,
  resolveExpandedFolderId,
} from "@/features/home/lib/librarySectionSelectors";

const LIBRARY_PAGE_SIZE = 12;

type HomeLibrarySectionProps = {
  userId: string | null;
  loading: boolean;
  isError: boolean;
  items: UserBookWithInfo[];
  emptyText: string;
  onOpenBook: (userBookId: string) => void;
};

type ActiveLibraryDialog =
  | { type: "closed" }
  | { type: "move" }
  | { type: "create" }
  | { type: "deleteBooks" }
  | { type: "deleteFolder"; folder: LibraryFolder }
  | { type: "renameFolder"; folder: LibraryFolder };

type LibraryDialogState = ActiveLibraryDialog & { session: number };

export default function HomeLibrarySection({
  userId,
  loading,
  isError,
  items,
  emptyText,
  onOpenBook,
}: HomeLibrarySectionProps) {
  const {
    data: foldersData,
    isLoading: foldersLoading,
    isError: foldersError,
  } = useLibraryFolders(userId);
  const {
    createFolder,
    moveBooks,
    removeBooks,
    removeFolder,
    renameFolder,
    isCreatingFolder,
    isMovingBooks,
    isDeletingBooks,
    isDeletingFolder,
    isRenamingFolder,
  } = useHomeLibraryMutations();
  const {
    isEditMode,
    selectedBookIds,
    selectedBookIdSet,
    selectedBooks,
    selectedCount,
    toggleBookSelected,
    toggleEditMode,
    clearSelection,
  } = useLibraryMultiSelect(items);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);
  const [filter, setFilter] = useState<LibraryFilterState>(
    INITIAL_LIBRARY_FILTER,
  );
  const [dialogState, setDialogState] = useState<LibraryDialogState>({
    type: "closed",
    session: 0,
  });

  const folders = useMemo(() => foldersData ?? [], [foldersData]);

  const statusCounts = useMemo(() => {
    const periodAndKeywordFiltered = filterByPeriodAndKeyword(
      items,
      filter.period,
      filter.keyword,
    );
    return countLibraryBooksByStatus(periodAndKeywordFiltered);
  }, [items, filter.period, filter.keyword]);

  const filteredItems = useMemo(
    () => filterAndSortLibraryBooks(items, filter),
    [items, filter],
  );

  const hasActiveFilter = useMemo(
    () => hasActiveLibraryFilter(filter),
    [filter],
  );

  const { folderEntries, folderOptions, unfiledBooks } = useMemo(
    () => deriveLibraryCollections(filteredItems, folders),
    [filteredItems, folders],
  );

  const filterResetKey = `${filter.status}|${filter.period}|${filter.sort}|${filter.keyword.trim()}`;
  const {
    visibleItems: visibleUnfiledBooks,
    hasMore: hasMoreUnfiledBooks,
    totalCount: totalUnfiledCount,
    visibleCount: visibleUnfiledCount,
    sentinelRef: unfiledSentinelRef,
    loadMore: loadMoreUnfiledBooks,
  } = useInfiniteSlice(unfiledBooks, LIBRARY_PAGE_SIZE, filterResetKey);

  const effectiveExpandedFolderId = useMemo(
    () => resolveExpandedFolderId(expandedFolderId, folderEntries),
    [expandedFolderId, folderEntries],
  );
  const expandedFolderEntry = useMemo(
    () =>
      effectiveExpandedFolderId
        ? (folderEntries.find(
            ({ folder }) => folder.id === effectiveExpandedFolderId,
          ) ?? null)
        : null,
    [effectiveExpandedFolderId, folderEntries],
  );

  function closeDialog() {
    setDialogState((prev) => ({ type: "closed", session: prev.session }));
  }

  function openDialog(next: ActiveLibraryDialog) {
    setDialogState((prev) => ({ ...next, session: prev.session + 1 }));
  }

  async function handleCreateFolder(args: {
    name: string;
    coverUserBookId: string;
  }) {
    try {
      await createFolder({
        name: args.name,
        userBookIds: selectedBookIds,
        coverUserBookId: args.coverUserBookId,
      });
      closeDialog();
      clearSelection();
      return true;
    } catch {
      return false;
    }
  }

  async function handleMoveSelectedBooks(targetFolderId: string | null) {
    try {
      await moveBooks({
        userBookIds: selectedBookIds,
        targetFolderId,
      });
      closeDialog();
      clearSelection();
      return true;
    } catch {
      return false;
    }
  }

  async function handleDeleteSelectedBooks() {
    try {
      await removeBooks(selectedBookIds);
      closeDialog();
      clearSelection();
    } catch {
      return;
    }
  }

  async function handleDeleteFolder() {
    if (dialogState.type !== "deleteFolder") return false;

    try {
      await removeFolder({
        folderId: dialogState.folder.id,
        deleteBooks: true,
      });
      closeDialog();
      return true;
    } catch {
      return false;
    }
  }

  async function handleRenameFolder(name: string) {
    if (dialogState.type !== "renameFolder") return false;

    try {
      await renameFolder({
        folderId: dialogState.folder.id,
        name,
      });
      closeDialog();
      return true;
    } catch {
      return false;
    }
  }

  function handleToggleEditMode() {
    if (isEditMode) {
      clearSelection();
      closeDialog();
    }
    toggleEditMode();
  }

  function renderRight(item: UserBookWithInfo) {
    if (item.status === "reading") return null;

    return (
      <div className="flex shrink-0 items-center">
        <Badge variant={item.status}>{STATUS_LABEL[item.status]}</Badge>
      </div>
    );
  }

  function renderBookRow(item: UserBookWithInfo) {
    const isSelected = selectedBookIdSet.has(item.id);
    return (
      <BookListRow
        key={item.id}
        thumbnail={item.book.thumbnail ?? ""}
        leading={
          isEditMode && isSelected ? (
            <span className="bg-accent-indigo/90 flex size-5 items-center justify-center rounded-sm text-white">
              <Check className="size-3.5" />
            </span>
          ) : undefined
        }
        hideThumbnailOnMobile
        hideAuthorOnMobile
        title={item.book.title}
        author={item.book.author}
        rating={
          item.rating !== null ? (
            <span className="hidden sm:inline-flex">
              <HomeRatingStars value={item.rating} />
            </span>
          ) : undefined
        }
        onClick={
          isEditMode
            ? () => toggleBookSelected(item.id)
            : () => onOpenBook(item.id)
        }
        right={renderRight(item)}
        className={cn(
          isEditMode && isSelected ? "bg-bg-surface-active" : undefined,
        )}
      />
    );
  }

  const isSectionLoading = loading || (Boolean(userId) && foldersLoading);
  const isSectionError = isError || foldersError;

  return (
    <>
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="typo-heading-sm text-text-primary">나의 서재</h2>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isEditMode ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => openDialog({ type: "move" })}
                >
                  폴더로 이동
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => openDialog({ type: "create" })}
                >
                  폴더 만들기
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="hover:text-accent-red focus:text-accent-red"
                  variant="outline"
                  disabled={selectedCount === 0}
                  onClick={() => openDialog({ type: "deleteBooks" })}
                >
                  책 삭제
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleEditMode}
            >
              {isEditMode ? "저장" : "편집"}
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {isSectionLoading ? (
            <HomeBookSectionSkeleton layout="row" />
          ) : isSectionError ? (
            <StateFallback
              variant="dashed"
              tone="danger"
              role="alert"
              icon={AlertCircle}
              title="서재를 불러오지 못했습니다."
            />
          ) : items.length === 0 ? (
            <StateFallback
              variant="dashed"
              icon={BookOpen}
              title={emptyText}
            />
          ) : (
            <>
              <LibraryFilterBar
                filter={filter}
                statusCounts={statusCounts}
                filteredCount={filteredItems.length}
                hasActiveFilter={hasActiveFilter}
                onStatusChange={(status) =>
                  setFilter((prev) => ({ ...prev, status }))
                }
                onPeriodChange={(period) =>
                  setFilter((prev) => ({ ...prev, period }))
                }
                onSortChange={(sort) =>
                  setFilter((prev) => ({ ...prev, sort }))
                }
                onKeywordChange={(keyword) =>
                  setFilter((prev) => ({ ...prev, keyword }))
                }
                onReset={() => setFilter(INITIAL_LIBRARY_FILTER)}
              />

              {filteredItems.length === 0 ? (
                <StateFallback
                  variant="dashed"
                  icon={SearchX}
                  title="선택한 조건에 맞는 책이 없습니다."
                  action={
                    hasActiveFilter ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setFilter(INITIAL_LIBRARY_FILTER)}
                      >
                        필터 초기화
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <>
                  {folderEntries.length > 0 ? (
                    <div className="space-y-3">
                      <div className="grid gap-2 md:grid-cols-2">
                        {folderEntries.map(({ folder, books }) => (
                          <LibraryFolderCard
                            key={folder.id}
                            folder={folder}
                            books={books}
                            isExpanded={effectiveExpandedFolderId === folder.id}
                            onToggle={() =>
                              setExpandedFolderId((prev) =>
                                prev === folder.id ? null : folder.id,
                              )
                            }
                          />
                        ))}
                      </div>

                      <AnimatePresence initial={false} mode="wait">
                        {expandedFolderEntry ? (
                          <motion.div
                            key={expandedFolderEntry.folder.id}
                            initial={
                              prefersReducedMotion
                                ? false
                                : { opacity: 0, height: 0, y: -4 }
                            }
                            animate={{ opacity: 1, height: "auto", y: 0 }}
                            exit={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, height: 0, y: -4 }
                            }
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    duration: 0.22,
                                    ease: [0.32, 0.72, 0, 1],
                                  }
                            }
                            className="overflow-hidden p-px"
                          >
                            <div className="border-accent-indigo/40 ring-accent-indigo/40 bg-bg-surface-hover space-y-3 rounded-lg border p-3 ring-1 sm:p-4">
                              <div className="flex flex-wrap items-center gap-2 px-1">
                                <p className="typo-label-md text-text-primary">
                                  {expandedFolderEntry.folder.name}
                                </p>
                                {!isEditMode ? (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="text-text-secondary hover:text-text-primary h-7 gap-1 px-2 text-xs"
                                      onClick={() =>
                                        openDialog({
                                          type: "renameFolder",
                                          folder: expandedFolderEntry.folder,
                                        })
                                      }
                                    >
                                      <Pencil
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      이름 변경
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="text-text-secondary hover:text-accent-red focus:text-accent-red h-7 gap-1 px-2 text-xs"
                                      onClick={() =>
                                        openDialog({
                                          type: "deleteFolder",
                                          folder: expandedFolderEntry.folder,
                                        })
                                      }
                                    >
                                      <Trash2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                      폴더 삭제
                                    </Button>
                                  </div>
                                ) : null}
                              </div>
                              <div className="grid gap-2 md:grid-cols-2">
                                {expandedFolderEntry.books.map((item) =>
                                  renderBookRow(item),
                                )}
                              </div>
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  ) : null}

                  {visibleUnfiledBooks.length > 0 ? (
                    <div
                      className={cn(
                        "space-y-2",
                        folderEntries.length > 0
                          ? "border-divider mt-6 border-t pt-4"
                          : undefined,
                      )}
                    >
                      <div className="grid min-w-0 gap-2 md:grid-cols-2">
                        {visibleUnfiledBooks.map((item, index) => (
                          <div
                            key={item.id}
                            className="min-w-0"
                            style={
                              index >= LIBRARY_PAGE_SIZE
                                ? {
                                    contentVisibility: "auto",
                                    containIntrinsicSize: "auto none auto 88px",
                                  }
                                : undefined
                            }
                          >
                            {renderBookRow(item)}
                          </div>
                        ))}
                      </div>

                      {hasMoreUnfiledBooks ? (
                        <div
                          ref={unfiledSentinelRef}
                          className="flex flex-col items-center justify-center gap-2 pt-4"
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={loadMoreUnfiledBooks}
                            className="gap-1.5"
                          >
                            더 보기 ({visibleUnfiledCount} / {totalUnfiledCount}
                            권)
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <LibraryMoveBooksDialog
        key={`move-${dialogState.session}`}
        open={dialogState.type === "move"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closeDialog();
        }}
        selectedCount={selectedCount}
        folderOptions={folderOptions}
        isPending={isMovingBooks}
        onConfirm={handleMoveSelectedBooks}
      />

      <LibraryCreateFolderDialog
        key={`create-${dialogState.session}`}
        open={dialogState.type === "create"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closeDialog();
        }}
        selectedBooks={selectedBooks}
        selectedCount={selectedCount}
        isPending={isCreatingFolder}
        onConfirm={handleCreateFolder}
      />

      <LibraryDeleteBooksDialog
        open={dialogState.type === "deleteBooks"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closeDialog();
        }}
        selectedCount={selectedCount}
        selectedBookTitle={selectedBooks[0]?.book.title ?? ""}
        isPending={isDeletingBooks}
        onConfirm={handleDeleteSelectedBooks}
      />

      <LibraryDeleteFolderDialog
        open={dialogState.type === "deleteFolder"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closeDialog();
        }}
        targetFolder={
          dialogState.type === "deleteFolder" ? dialogState.folder : null
        }
        isPending={isDeletingFolder}
        onConfirm={handleDeleteFolder}
      />

      <LibraryRenameFolderDialog
        key={`rename-${dialogState.session}`}
        open={dialogState.type === "renameFolder"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) closeDialog();
        }}
        initialName={
          dialogState.type === "renameFolder" ? dialogState.folder.name : ""
        }
        isPending={isRenamingFolder}
        onConfirm={handleRenameFolder}
      />
    </>
  );
}
