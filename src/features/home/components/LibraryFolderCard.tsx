import { Folder, FolderOpen, ImageOff } from "lucide-react";
import type { LibraryFolder, UserBookWithInfo } from "@/shared/types/db";
import { cn } from "@/lib/utils";
import { THUMB_SIZES } from "@/shared/constants/thumbnail";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";

type FolderCoverProps = {
  folder: LibraryFolder;
  books: UserBookWithInfo[];
};

function FolderCover({ folder, books }: FolderCoverProps) {
  const coverBook =
    books.find(
      (book) =>
        book.id === folder.cover_user_book_id && Boolean(book.book.thumbnail),
    ) ?? books.find((book) => Boolean(book.book.thumbnail));
  if (!coverBook?.book.thumbnail) {
    return (
      <div className="bg-bg-surface-subtitle text-text-secondary border-border-default flex h-20 w-16 items-center justify-center rounded-md border">
        <ImageOff className="size-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={toProxiedThumbnailSrc(coverBook.book.thumbnail, THUMB_SIZES.SMALL)}
      alt={folder.name}
      loading="lazy"
      decoding="async"
      className="bg-bg-surface-subtitle border-border-default h-20 w-16 rounded-md border object-cover"
    />
  );
}

type LibraryFolderCardProps = {
  folder: LibraryFolder;
  books: UserBookWithInfo[];
  isExpanded: boolean;
  onToggle: () => void;
};

export default function LibraryFolderCard({
  folder,
  books,
  isExpanded,
  onToggle,
}: LibraryFolderCardProps) {
  return (
    <div
      className={cn(
        "border-border-default bg-bg-surface hover:border-border-hover hover:bg-bg-surface-hover has-[button[data-folder-trigger='true']:focus-visible]:ring-ring group relative flex w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-[background-color,border-color,opacity] duration-150 active:opacity-80 has-[button[data-folder-trigger='true']:focus-visible]:ring-2 has-[button[data-folder-trigger='true']:focus-visible]:ring-offset-2",
        isExpanded
          ? "bg-bg-surface-active ring-accent-indigo/40 ring-1"
          : undefined,
      )}
    >
      <FolderCover folder={folder} books={books} />

      <div className="flex min-w-0 flex-1 items-stretch gap-2">
        <div
          aria-hidden="true"
          className={cn(
            "w-0.5 shrink-0 rounded-full",
            isExpanded ? "bg-accent-indigo" : "bg-border-default",
          )}
        />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            data-folder-trigger="true"
            aria-expanded={isExpanded}
            onClick={onToggle}
            className="typo-label-md text-text-primary block w-full cursor-pointer truncate text-left outline-none after:absolute after:inset-0 after:z-10 after:content-['']"
          >
            {folder.name}
          </button>
          <p className="typo-label-sm text-text-secondary mt-1">
            {books.length}권
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="text-text-secondary ml-auto flex shrink-0 items-center"
      >
        {isExpanded ? (
          <FolderOpen className="size-4" />
        ) : (
          <Folder className="size-4" />
        )}
      </div>
    </div>
  );
}
