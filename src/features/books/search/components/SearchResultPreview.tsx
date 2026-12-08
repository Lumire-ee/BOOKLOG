import { useState } from "react";
import { ChevronDown, ChevronUp, MapPin } from "lucide-react";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import type {
  GeolocationStatus,
  UserCoordinates,
} from "../hooks/useNearbyLibraryPreference";
import type { SearchBook } from "../lib/types";
import NearbyLibraryPanel from "./NearbyLibraryPanel";

interface SearchResultPreviewProps {
  book: SearchBook | null;
  nearbyLibraryEnabled?: boolean;
  coords?: UserCoordinates | null;
  geoStatus?: GeolocationStatus;
  geoError?: string | null;
}

export default function SearchResultPreview({
  book,
  nearbyLibraryEnabled = false,
  coords = null,
  geoStatus = "idle",
  geoError = null,
}: SearchResultPreviewProps) {
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(true);
  const [openLibraryBookKey, setOpenLibraryBookKey] = useState<string | null>(
    null,
  );

  if (!book) return null;

  const bookKey = `${book.isbn ?? ""}|${book.title}|${book.author}`;
  const isLibraryOpen = nearbyLibraryEnabled && openLibraryBookKey === bookKey;
  const imageSrc = toDirectThumbnailSrc(book.image);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto pr-1">
      <div className="flex justify-center gap-4 py-3">
        <div className="shrink-0">
          {imageSrc ? (
            <img
              key={imageSrc}
              src={imageSrc}
              alt={book.title}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(event) => {
                fallbackToProxiedThumbnail(event.currentTarget, book.image);
              }}
              className="bg-bg-surface-subtitle border-border-default h-44 w-32 rounded-lg border object-cover"
            />
          ) : (
            <div className="bg-bg-surface-subtitle border-border-default text-text-tertiary flex h-44 w-32 items-center justify-center rounded-lg border text-xs">
              표지 없음
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="typo-heading-sm text-text-primary line-clamp-2">
            {book.title}
          </h2>

          <p className="typo-body-sm text-text-secondary line-clamp-1">
            {book.publisher
              ? `${book.author} · ${book.publisher}`
              : book.author}
            {book.pageCount ? ` · ${book.pageCount}쪽` : ""}
          </p>
        </div>

        {/* 독립 토글 버튼 바: 책 소개 vs 근처 도서관 */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            aria-expanded={isDescriptionOpen}
            onClick={() => setIsDescriptionOpen((prev) => !prev)}
            className="typo-caption text-text-secondary hover:text-text-primary inline-flex cursor-pointer items-center gap-1 font-medium transition-colors focus-visible:outline-none"
          >
            {isDescriptionOpen ? (
              <>
                책 소개 접기
                <ChevronUp className="size-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                책 소개 보기
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </>
            )}
          </button>

          {nearbyLibraryEnabled ? (
            <button
              type="button"
              aria-expanded={isLibraryOpen}
              onClick={() =>
                setOpenLibraryBookKey((prev) =>
                  prev === bookKey ? null : bookKey,
                )
              }
              className="typo-caption text-accent-indigo inline-flex cursor-pointer items-center gap-1 font-medium transition-opacity hover:opacity-80 focus-visible:outline-none"
            >
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {isLibraryOpen ? (
                <>
                  근처 도서관 접기
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  근처 도서관 소장 확인
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          ) : null}
        </div>

        {isDescriptionOpen ? (
          <div className="border-border-default border-l-2 pl-3">
            {book.description ? (
              <p className="typo-caption text-text-body line-clamp-3 break-keep">
                {book.description}
              </p>
            ) : (
              <p className="typo-caption text-text-secondary">
                책 소개가 제공되지 않습니다.
              </p>
            )}
          </div>
        ) : null}

        {isLibraryOpen ? (
          <NearbyLibraryPanel
            book={book}
            enabled={nearbyLibraryEnabled}
            coords={coords}
            geoStatus={geoStatus}
            geoError={geoError}
            triggerMode="auto"
          />
        ) : null}
      </div>
    </div>
  );
}
