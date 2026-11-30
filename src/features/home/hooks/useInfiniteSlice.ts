import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type UseInfiniteSliceResult<T> = {
  visibleItems: T[];
  hasMore: boolean;
  totalCount: number;
  visibleCount: number;
  sentinelRef: (node: HTMLDivElement | null) => void;
  loadMore: () => void;
};

export function useInfiniteSlice<T>(
  items: ReadonlyArray<T>,
  pageSize: number,
  resetKey: string,
): UseInfiniteSliceResult<T> {
  const [sliceState, setSliceState] = useState(() => ({
    key: resetKey,
    count: pageSize,
  }));

  const effectiveCount =
    sliceState.key === resetKey ? sliceState.count : pageSize;

  const hasMore = effectiveCount < items.length;

  const loadMore = useCallback(() => {
    setSliceState((prev) => {
      const baseCount = prev.key === resetKey ? prev.count : pageSize;
      const nextCount = Math.min(baseCount + pageSize, items.length);
      if (prev.key === resetKey && nextCount === prev.count) {
        return prev;
      }
      return { key: resetKey, count: nextCount };
    });
  }, [items.length, pageSize, resetKey]);

  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelNodeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    observerRef.current?.disconnect();
    observerRef.current = null;

    if (!hasMore || !sentinelNodeRef.current) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: "200px 0px" },
    );

    observer.observe(sentinelNodeRef.current);
    observerRef.current = observer;

    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, [hasMore, loadMore, effectiveCount]);

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      sentinelNodeRef.current = node;
      observerRef.current?.disconnect();
      observerRef.current = null;

      if (!node || !hasMore || typeof IntersectionObserver === "undefined") {
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            loadMore();
          }
        },
        { rootMargin: "200px 0px" },
      );

      observer.observe(node);
      observerRef.current = observer;
    },
    [hasMore, loadMore],
  );

  const visibleItems = useMemo(
    () => items.slice(0, effectiveCount),
    [items, effectiveCount],
  );

  return {
    visibleItems,
    hasMore,
    totalCount: items.length,
    visibleCount: visibleItems.length,
    sentinelRef,
    loadMore,
  };
}
