import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { fetchBookDescription } from "../api/bookDescriptionApi";
import { extractIsbn13 } from "../api/nearbyLibraryApi";

interface BookDescriptionTextProps {
  description?: string | null;
  isbn?: string;
  className?: string;
}

function formatFallbackDescription(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  // 문장 종결 부호(. ! ? … " ' ) 」 』)로 끝나지 않고 중간에 잘린 경우 자연스럽게 말줄임 보정
  if (/[.!?…"'”’)\]}」』]$/.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}…`;
}

export default function BookDescriptionText({
  description,
  isbn,
  className,
}: BookDescriptionTextProps) {
  const trimmed = description?.trim() ?? "";
  const isbn13 = extractIsbn13(isbn);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement | null>(null);

  const identityKey = `${isbn13}|${trimmed}`;
  const isExpanded = Boolean(trimmed) && expandedKey === identityKey;

  const { data: fullDescription, isFetching } = useQuery({
    queryKey: ["bookDescription", isbn13],
    queryFn: ({ signal }) => fetchBookDescription(isbn13, signal),
    enabled: isExpanded && Boolean(isbn13),
    staleTime: 24 * 60 * 60 * 1000,
    retry: 0,
  });

  useEffect(() => {
    const el = textRef.current;
    if (!el || !trimmed || isExpanded) return;

    const measure = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [trimmed, isExpanded]);

  if (!trimmed) {
    return (
      <p className={cn("typo-caption text-text-secondary", className)}>
        책 소개가 제공되지 않습니다.
      </p>
    );
  }

  const displayText = isExpanded
    ? fullDescription || formatFallbackDescription(trimmed)
    : trimmed;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="relative">
        <p
          ref={textRef}
          className={cn(
            "typo-caption text-text-body break-keep whitespace-pre-line",
            !isExpanded && "line-clamp-5",
          )}
        >
          {displayText}
        </p>

        {!isExpanded && isOverflowing ? (
          <button
            type="button"
            aria-label="책 소개 전문 보기"
            onClick={() => setExpandedKey(identityKey)}
            className="typo-caption text-text-secondary hover:text-text-primary mt-0.5 inline-flex cursor-pointer items-center font-medium transition-colors focus-visible:outline-none"
          >
            ...
          </button>
        ) : null}
      </div>

      {isExpanded ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpandedKey(null)}
            className="typo-caption text-text-tertiary hover:text-text-primary inline-flex cursor-pointer items-center font-medium transition-colors focus-visible:outline-none"
          >
            접기
          </button>
          {isFetching ? (
            <span className="typo-caption text-text-tertiary text-[11px]">
              전문 불러오는 중...
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
