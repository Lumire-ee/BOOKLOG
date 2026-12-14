import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { fetchBookDescription } from "../api/bookDescriptionApi";
import { extractIsbn13 } from "../api/nearbyLibraryApi";
import { cleanDescriptionText } from "../lib/normalize";

interface BookDescriptionTextProps {
  description?: string | null;
  isbn?: string;
  className?: string;
}

export default function BookDescriptionText({
  description,
  isbn,
  className,
}: BookDescriptionTextProps) {
  const trimmed = cleanDescriptionText(description);
  const isbn13 = extractIsbn13(isbn);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement | null>(null);

  // 초기 소개가 없을 때만 정보나루 소개를 조회한다. 이미 있으면 원문을 유지한다.
  const { data: fallbackDescription, isFetching } = useQuery({
    queryKey: ["bookDescription", isbn13],
    queryFn: ({ signal }) => fetchBookDescription(isbn13, signal),
    enabled: !trimmed && Boolean(isbn13),
    staleTime: 24 * 60 * 60 * 1000,
    retry: 0,
  });

  const baseText = trimmed || cleanDescriptionText(fallbackDescription);

  const identityKey = `${isbn13}|${baseText}`;
  const isExpanded = Boolean(baseText) && expandedKey === identityKey;

  useEffect(() => {
    const el = textRef.current;
    if (!el || !baseText || isExpanded) return;

    const measure = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [baseText, isExpanded]);

  if (!baseText) {
    return (
      <p className={cn("typo-caption text-text-secondary", className)}>
        {isFetching ? "책 소개 불러오는 중..." : "책 소개가 제공되지 않습니다."}
      </p>
    );
  }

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
          {baseText}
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
        </div>
      ) : null}
    </div>
  );
}
