import { cn } from "@/lib/utils";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
  toProxiedThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import { THUMB_SIZES } from "@/shared/constants/thumbnail";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

const LONG_PRESS_MS = 400;
const LONG_PRESS_MOVE_THRESHOLD_PX = 8;

type BookListRowProps = {
  leading?: ReactNode;
  thumbnail: string;
  thumbnailOverlay?: ReactNode;
  centerOverlay?: ReactNode;
  hideThumbnailOnMobile?: boolean;
  hideAuthorOnMobile?: boolean;
  directThumbnail?: boolean;
  imageLoading?: "eager" | "lazy";
  imageFetchPriority?: "high" | "low" | "auto";
  title: string;
  author: string;
  rating?: ReactNode;
  right?: ReactNode;
  topRight?: ReactNode;
  onClick?: () => void;
  onLongPress?: () => void;
  onHover?: () => void;
  className?: string;
  titleClassName?: string;
};

function BookListRowContent({
  leading,
  thumbnail,
  thumbnailOverlay,
  hideThumbnailOnMobile,
  hideAuthorOnMobile,
  directThumbnail = false,
  imageLoading = "lazy",
  imageFetchPriority = "auto",
  title,
  author,
  rating,
  right,
  titleClassName,
  onClick,
  hasTopRight,
}: Pick<
  BookListRowProps,
  | "leading"
  | "thumbnail"
  | "thumbnailOverlay"
  | "hideThumbnailOnMobile"
  | "hideAuthorOnMobile"
  | "directThumbnail"
  | "imageLoading"
  | "imageFetchPriority"
  | "title"
  | "author"
  | "rating"
  | "right"
  | "titleClassName"
  | "onClick"
> & {
  hasTopRight: boolean;
}) {
  const imageSrc = directThumbnail
    ? toDirectThumbnailSrc(thumbnail)
    : toProxiedThumbnailSrc(thumbnail, THUMB_SIZES.SMALL);

  return (
    <>
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div
        className={cn(
          "relative shrink-0",
          hideThumbnailOnMobile ? "hidden sm:block" : undefined,
        )}
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={title}
            loading={imageLoading}
            fetchPriority={imageFetchPriority}
            decoding="async"
            referrerPolicy={directThumbnail ? "no-referrer" : undefined}
            onError={
              directThumbnail
                ? (event) => {
                    fallbackToProxiedThumbnail(event.currentTarget, thumbnail);
                  }
                : undefined
            }
            className="bg-bg-surface-subtitle border-border-default h-16 w-12 rounded-md border object-cover"
          />
        ) : (
          <div className="bg-bg-surface-subtitle border-border-default h-16 w-12 rounded-md border" />
        )}
        {thumbnailOverlay ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            {thumbnailOverlay}
          </div>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        {onClick ? (
          <button
            type="button"
            data-row-trigger="true"
            onClick={onClick}
            className={cn(
              "typo-label-md text-text-primary block w-full cursor-pointer truncate text-left outline-none after:absolute after:inset-0 after:z-10 after:content-['']",
              titleClassName,
            )}
          >
            {title}
          </button>
        ) : (
          <p
            className={cn(
              "typo-label-md text-text-primary truncate",
              titleClassName,
            )}
          >
            {title}
          </p>
        )}
        <p
          className={cn(
            "typo-label-sm text-text-secondary truncate",
            hideAuthorOnMobile ? "hidden sm:block" : undefined,
          )}
        >
          {formatAuthor(author)}
        </p>
        {rating ? <div className="mt-1">{rating}</div> : null}
      </div>

      {right ? (
        <div
          className={cn(
            "relative z-20 ml-auto flex shrink-0 flex-col items-end",
            hasTopRight
              ? "mr-9 transition-[margin] duration-150 ease-out [@media(hover:hover)]:mr-0 [@media(hover:hover)]:group-focus-within:mr-10 [@media(hover:hover)]:group-hover:mr-10"
              : "",
          )}
        >
          {right}
        </div>
      ) : null}
    </>
  );
}

export default function BookListRow({
  leading,
  thumbnail,
  thumbnailOverlay,
  centerOverlay,
  hideThumbnailOnMobile,
  hideAuthorOnMobile,
  directThumbnail,
  imageLoading,
  imageFetchPriority,
  title,
  author,
  rating,
  right,
  topRight,
  onClick,
  onLongPress,
  onHover,
  className,
  titleClassName,
}: BookListRowProps) {
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };

  useEffect(() => clearLongPressTimer, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!onLongPress) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    clearLongPressTimer();
    suppressNextClickRef.current = false;
    pressOriginRef.current = { x: event.clientX, y: event.clientY };

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      pressOriginRef.current = null;
      suppressNextClickRef.current = true;
      onLongPress();
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const origin = pressOriginRef.current;
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (
      Math.abs(dx) > LONG_PRESS_MOVE_THRESHOLD_PX ||
      Math.abs(dy) > LONG_PRESS_MOVE_THRESHOLD_PX
    ) {
      clearLongPressTimer();
    }
  };

  const handleClick = onClick
    ? () => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          return;
        }
        onClick();
      }
    : undefined;

  return (
    <div
      onMouseEnter={onHover}
      onPointerDown={onLongPress ? handlePointerDown : undefined}
      onPointerMove={onLongPress ? handlePointerMove : undefined}
      onPointerUp={onLongPress ? clearLongPressTimer : undefined}
      onPointerCancel={onLongPress ? clearLongPressTimer : undefined}
      onPointerLeave={onLongPress ? clearLongPressTimer : undefined}
      className={cn(
        "group hover:bg-bg-surface-hover has-[button[data-row-trigger='true']:focus-visible]:ring-ring relative flex w-full min-w-0 items-center gap-4 rounded-md px-2 py-3 text-left transition-colors duration-150 has-[button[data-item-menu='true']:hover]:bg-transparent has-[button[data-row-trigger='true']:focus-visible]:ring-2 has-[button[data-row-trigger='true']:focus-visible]:ring-offset-2",
        onClick
          ? "active:bg-bg-surface-active cursor-pointer whitespace-normal active:opacity-80"
          : undefined,
        onLongPress ? "select-none" : undefined,
        className,
      )}
    >
      {topRight ? (
        <div className="absolute top-1/2 right-1 z-20 -translate-y-1/2">
          {topRight}
        </div>
      ) : null}
      {centerOverlay ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          {centerOverlay}
        </div>
      ) : null}
      <BookListRowContent
        leading={leading}
        thumbnail={thumbnail}
        thumbnailOverlay={thumbnailOverlay}
        hideThumbnailOnMobile={hideThumbnailOnMobile}
        hideAuthorOnMobile={hideAuthorOnMobile}
        directThumbnail={directThumbnail}
        imageLoading={imageLoading}
        imageFetchPriority={imageFetchPriority}
        title={title}
        author={author}
        rating={rating}
        right={right}
        titleClassName={titleClassName}
        onClick={handleClick}
        hasTopRight={Boolean(topRight)}
      />
    </div>
  );
}
