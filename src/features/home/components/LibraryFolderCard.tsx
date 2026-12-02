import {
  EllipsisVertical,
  Folder,
  FolderOpen,
  ImageOff,
  Pencil,
  Trash2,
} from "lucide-react";
import type { LibraryFolder, UserBookWithInfo } from "@/shared/types/db";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
      className="bg-bg-surface-subtitle h-20 w-16 rounded-md object-cover"
    />
  );
}

type LibraryFolderCardProps = {
  folder: LibraryFolder;
  books: UserBookWithInfo[];
  isExpanded: boolean;
  isEditMode: boolean;
  onToggle: () => void;
  onRequestRename: (folder: LibraryFolder) => void;
  onRequestDelete: (folder: LibraryFolder) => void;
};

export default function LibraryFolderCard({
  folder,
  books,
  isExpanded,
  isEditMode,
  onToggle,
  onRequestRename,
  onRequestDelete,
}: LibraryFolderCardProps) {
  return (
    <div
      className={cn(
        "border-border-default bg-bg-elevated hover:bg-bg-surface-hover has-[button[data-folder-trigger='true']:focus-visible]:ring-ring group relative flex w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-left transition-[background-color,transform] duration-150 active:scale-[0.99] has-[button[data-folder-trigger='true']:focus-visible]:ring-2 has-[button[data-folder-trigger='true']:focus-visible]:ring-offset-2",
        isExpanded
          ? "bg-bg-surface-hover ring-accent-indigo/40 ring-1"
          : "has-[button[data-item-menu='true']:hover]:bg-bg-elevated",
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
        className={cn(
          "text-text-secondary ml-auto flex shrink-0 items-center transition-[margin] duration-150 ease-out",
          !isEditMode
            ? "mr-10 [@media(hover:hover)]:mr-0 [@media(hover:hover)]:group-focus-within:mr-10 [@media(hover:hover)]:group-hover:mr-10 [@media(hover:hover)]:group-has-[button[data-item-menu='true'][data-state='open']]:mr-10"
            : undefined,
        )}
      >
        {isExpanded ? (
          <FolderOpen className="size-4" />
        ) : (
          <Folder className="size-4" />
        )}
      </div>

      {!isEditMode ? (
        <div className="absolute top-1/2 right-1 z-20 -translate-y-1/2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="iconGhost"
                size="icon-sm"
                data-item-menu="true"
                aria-label={`${folder.name} 메뉴 열기`}
                className="hover:bg-bg-surface-hover text-text-primary pointer-events-auto size-9 border-0 bg-transparent opacity-100 shadow-none transition-opacity sm:size-8 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:data-[state=open]:pointer-events-auto [@media(hover:hover)]:data-[state=open]:opacity-100 data-[state=open]:pointer-events-auto data-[state=open]:opacity-100"
              >
                <EllipsisVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => {
                  requestAnimationFrame(() => onRequestRename(folder));
                }}
              >
                <Pencil className="size-4" />
                폴더 이름 변경
              </DropdownMenuItem>
              <DropdownMenuItem
                className="hover:text-accent-red focus:text-accent-red"
                onSelect={() => {
                  requestAnimationFrame(() => onRequestDelete(folder));
                }}
              >
                <Trash2 className="size-4" />
                폴더 삭제
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </div>
  );
}
