import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface BookDescriptionTextProps {
  description?: string | null;
  className?: string;
}

export default function BookDescriptionText({
  description,
  className,
}: BookDescriptionTextProps) {
  const trimmed = description?.trim() ?? "";
  const [expandedText, setExpandedText] = useState<string | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement | null>(null);

  const isExpanded = Boolean(trimmed) && expandedText === trimmed;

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
          {trimmed}
        </p>

        {!isExpanded && isOverflowing ? (
          <button
            type="button"
            aria-label="책 소개 전문 보기"
            onClick={() => setExpandedText(trimmed)}
            className="typo-caption text-text-secondary hover:text-text-primary mt-0.5 inline-flex cursor-pointer items-center font-medium transition-colors focus-visible:outline-none"
          >
            ...
          </button>
        ) : null}
      </div>

      {isExpanded ? (
        <button
          type="button"
          onClick={() => setExpandedText(null)}
          className="typo-caption text-text-tertiary hover:text-text-primary inline-flex cursor-pointer items-center font-medium transition-colors focus-visible:outline-none"
        >
          접기
        </button>
      ) : null}
    </div>
  );
}
