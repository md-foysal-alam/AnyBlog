import { useCallback, useEffect, useRef, useState } from "react";
import { PAGE_SIZE } from "../constants.js";

// Client-side pagination with an IntersectionObserver sentinel.
// `resetKey` is any string that changes when the list changes shape
// (filters, sort, search) and sends you back to the first page.
export default function useInfiniteScroll(total, resetKey) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef(null);

  const hasMore = visibleCount < total;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [resetKey]);

  useEffect(() => {
    const node = sentinelRef.current;

    if (!node || !hasMore || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((count) => count + PAGE_SIZE);
        }
      },
      { rootMargin: "400px" }
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, visibleCount]);

  const loadMore = useCallback(
    () => setVisibleCount((count) => count + PAGE_SIZE),
    []
  );

  return { visibleCount, hasMore, sentinelRef, loadMore };
}
