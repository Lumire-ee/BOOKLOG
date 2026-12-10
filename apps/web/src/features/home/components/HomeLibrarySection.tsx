import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownAZ,
  BookOpen,
  Check,
  FolderInput,
  FolderPlus,
  Pencil,
  SearchX,
  Trash2,
} from "lucide-react";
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
import { setLibraryEditMode } from "@/features/home/lib/libraryEditModeStore";
import { STATUS_LABEL } from "@/features/home/lib/librarySectionConstants";
import {
  countLibraryBooksByStatus,
  filterAndSortLibraryBooks,
  filterByPeriodAndKeyword,
  hasActiveLibraryFilter,
  INITIAL_LIBRARY_FILTER,
  sortBooksByTitleNatural,
  type LibraryFilterState,
} from "@/features/home/lib/libraryFilter";
import {
  deriveLibraryCollections,
  resolveExpandedFolderId,
} from "@/features/home/lib/librarySectionSelectors";

const LIBRARY_PAGE_SIZE = 12;
const FOLDER_TITLE_SORT_STORAGE_KEY = "booklog:folder-title-sort-v2";

function readInitialFolderTitleSort(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const saved = window.localStorage.getItem(FOLDER_TITLE_SORT_STORAGE_KEY);
    return saved === null ? true : saved === "1";
  } catch {
    return true;
  }
}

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
    selectBooks,
    enterEditModeWithBook,
    toggleEditMode,
    clearSelection,
  } = useLibraryMultiSelect(items);

  const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);
  const [lastExpandedFolderByRow, setLastExpandedFolderByRow] = useState<
    Record<number, string>
  >({});
  const [isFolderTitleSort, setIsFolderTitleSort] = useState<boolean>(
    readInitialFolderTitleSort,
  );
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
  const folderRows = useMemo(() => {
    const rows: Array<Array<(typeof folderEntries)[number]>> = [];
    for (let index = 0; index < folderEntries.length; index += 2) {
      rows.push(folderEntries.slice(index, index + 2));
    }
    return rows;
  }, [folderEntries]);

  function handleToggleFolder(folderId: string, rowIndex: number) {
    setLastExpandedFolderByRow((prev) =>
      prev[rowIndex] === folderId ? prev : { ...prev, [rowIndex]: folderId },
    );
    setExpandedFolderId((prev) => (prev === folderId ? null : folderId));
  }

  function renderExpandedFolderPanel(
    entry: (typeof folderEntries)[number],
    isOpen: boolean,
  ) {
    const books =
      isFolderTitleSort && filter.sort !== "title_asc"
        ? sortBooksByTitleNatural(entry.books)
        : entry.books;

    return (
      <div
        aria-hidden={!isOpen || undefined}
        className={cn(
          "grid transition-[grid-template-rows,opacity,margin-top] duration-220 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          isOpen
            ? "mt-2 grid-rows-[1fr] opacity-100"
            : "pointer-events-none mt-0 grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden p-px">
          <div
            inert={!isOpen}
            className="border-accent-indigo/40 ring-accent-indigo/40 bg-bg-surface-hover space-y-3 rounded-lg border p-3 ring-1 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="typo-label-md text-text-primary min-w-0 truncate">
                {entry.folder.name}
              </p>
              <div className="flex shrink-0 items-center gap-1">
                {!isEditMode ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="폴더 이름 변경"
                      title="이름 변경"
                      className="text-text-secondary hover:text-text-primary size-8"
                      onClick={() =>
                        openDialog({
                          type: "renameFolder",
                          folder: entry.folder,
                        })
                      }
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="폴더 삭제"
                      title="폴더 삭제"
                      className="text-text-secondary hover:text-accent-red focus:text-accent-red size-8"
                      onClick={() =>
                        openDialog({
                          type: "deleteFolder",
                          folder: entry.folder,
                        })
                      }
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </>
                ) : null}
                {filter.sort !== "title_asc" && entry.books.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={
                      isFolderTitleSort
                        ? "폴더 제목순 정렬 해제"
                        : "폴더 제목순 정렬"
                    }
                    title={
                      isFolderTitleSort
                        ? "제목순 정렬 켜짐 (클릭하여 해제)"
                        : "제목순 정렬"
                    }
                    aria-pressed={isFolderTitleSort}
                    onClick={handleToggleFolderTitleSort}
                    className={cn(
                      "size-8",
                      isFolderTitleSort
                        ? "bg-accent-indigo/15 text-accent-indigo hover:bg-accent-indigo/20 hover:text-accent-indigo"
                        : "text-text-secondary hover:text-text-primary",
                    )}
                  >
                    <ArrowDownAZ className="size-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {books.map((item) => renderBookRow(item))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function handleToggleFolderTitleSort() {
    setIsFolderTitleSort((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          FOLDER_TITLE_SORT_STORAGE_KEY,
          next ? "1" : "0",
        );
      } catch {
        // ignore storage quota or private mode errors
      }
      return next;
    });
  }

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

  function handleLongPressBook(userBookId: string) {
    if (isEditMode) return;
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        // ignore unsupported or blocked vibration
      }
    }
    enterEditModeWithBook(userBookId);
  }

  const allFilteredSelected =
    filteredItems.length > 0 &&
    filteredItems.every((item) => selectedBookIdSet.has(item.id));

  function handleToggleSelectAll() {
    if (allFilteredSelected) {
      clearSelection();
      return;
    }
    selectBooks(filteredItems.map((item) => item.id));
  }

  const canMoveSelectedBooks =
    selectedCount > 0 &&
    (folderOptions.length > 0 ||
      selectedBooks.some((book) => book.folder_id !== null));

  useEffect(() => {
    setLibraryEditMode(isEditMode);
    return () => {
      setLibraryEditMode(false);
    };
  }, [isEditMode]);

  useEffect(() => {
    if (!isEditMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dialogState.type === "closed") {
        clearSelection();
        toggleEditMode();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEditMode, dialogState.type, clearSelection, toggleEditMode]);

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
          isEditMode ? (
            <span
              aria-hidden="true"
              className={cn(
                "flex size-5 items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-150",
                isSelected
                  ? "border-accent-indigo bg-accent-indigo scale-105 text-white"
                  : "border-border-interactive bg-transparent text-transparent",
              )}
            >
              <Check className="size-3.5" strokeWidth={2.5} />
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
        onLongPress={
          !isEditMode ? () => handleLongPressBook(item.id) : undefined
        }
        right={renderRight(item)}
        className={cn(
          isEditMode && isSelected
            ? "bg-accent-indigo/10 ring-accent-indigo/50 ring-1"
            : undefined,
        )}
      />
    );
  }

  const isSectionLoading = loading || (Boolean(userId) && foldersLoading);
  const isSectionError = isError || foldersError;
  const canEditLibrary =
    !isSectionLoading && !isSectionError && items.length > 0;

  return (
    <>
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="typo-heading-sm text-text-primary">나의 서재</h2>
            {isEditMode ? (
              <span
                aria-live="polite"
                className="bg-accent-indigo/15 text-accent-indigo rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
              >
                {selectedCount}권 선택
              </span>
            ) : null}
          </div>
          {canEditLibrary ? (
            <div className="flex items-center justify-end gap-1.5">
              {isEditMode && filteredItems.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-text-secondary hover:text-text-primary px-2.5"
                  onClick={handleToggleSelectAll}
                >
                  {allFilteredSelected ? "선택 해제" : "전체 선택"}
                </Button>
              ) : null}
              <Button
                type="button"
                variant={isEditMode ? "default" : "outline"}
                size="sm"
                onClick={handleToggleEditMode}
              >
                {isEditMode ? "완료" : "편집"}
              </Button>
            </div>
          ) : null}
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
            <StateFallback variant="dashed" icon={BookOpen} title={emptyText} />
          ) : (
            <>
              <LibraryFilterBar
                filter={filter}
                statusCounts={statusCounts}
                filteredCount={filteredItems.length}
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
                  {folderRows.length > 0 ? (
                    <div className="space-y-2">
                      {folderRows.map((row, rowIndex) => {
                        const activeRowEntry =
                          row.find(
                            (entry) =>
                              entry.folder.id === effectiveExpandedFolderId,
                          ) ?? null;
                        const lastRowFolderId =
                          lastExpandedFolderByRow[rowIndex];
                        const desktopPanelEntry =
                          activeRowEntry ??
                          row.find(
                            (entry) => entry.folder.id === lastRowFolderId,
                          ) ??
                          row[0];

                        return (
                          <div key={row[0].folder.id}>
                            <div className="grid gap-2 md:grid-cols-2">
                              {row.map((entry) => {
                                const isExpanded =
                                  effectiveExpandedFolderId === entry.folder.id;
                                return (
                                  <div
                                    key={entry.folder.id}
                                    className="min-w-0"
                                  >
                                    <LibraryFolderCard
                                      folder={entry.folder}
                                      books={entry.books}
                                      isExpanded={isExpanded}
                                      onToggle={() =>
                                        handleToggleFolder(
                                          entry.folder.id,
                                          rowIndex,
                                        )
                                      }
                                    />
                                    <div className="md:hidden">
                                      {renderExpandedFolderPanel(
                                        entry,
                                        isExpanded,
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="hidden md:block">
                              {renderExpandedFolderPanel(
                                desktopPanelEntry,
                                Boolean(activeRowEntry),
                              )}
                            </div>
                          </div>
                        );
                      })}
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

      {isEditMode ? (
        <div
          role="toolbar"
          aria-label="선택한 책 일괄 편집"
          className="animate-in fade-in-0 slide-in-from-bottom-4 pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:w-auto sm:-translate-x-1/2 sm:p-0"
        >
          <div className="border-border-default bg-bg-elevated/95 elevation-float pointer-events-auto mx-auto grid w-full max-w-md grid-cols-3 gap-1 rounded-full border p-1.5 backdrop-blur-xl sm:min-w-[380px]">
            <button
              type="button"
              disabled={!canMoveSelectedBooks}
              title={
                folderOptions.length === 0 && selectedCount > 0
                  ? "이동할 폴더가 없습니다. 먼저 새 폴더를 만들어주세요."
                  : undefined
              }
              onClick={() => openDialog({ type: "move" })}
              className="text-text-primary hover:bg-bg-surface-hover active:bg-bg-surface-active focus-visible:ring-ring/50 flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FolderInput className="size-4 shrink-0" aria-hidden="true" />
              <span>폴더 이동</span>
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => openDialog({ type: "create" })}
              className="text-text-primary hover:bg-bg-surface-hover active:bg-bg-surface-active focus-visible:ring-ring/50 flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FolderPlus className="size-4 shrink-0" aria-hidden="true" />
              <span>새 폴더</span>
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => openDialog({ type: "deleteBooks" })}
              className="text-accent-red hover:bg-accent-red/10 active:bg-accent-red/15 focus-visible:ring-ring/50 flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {selectedCount > 0 ? `삭제 (${selectedCount})` : "삭제"}
              </span>
            </button>
          </div>
        </div>
      ) : null}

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
