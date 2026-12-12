import { useCallback, useEffect, useState } from "react";

type Paging = {
  hasNext: boolean;
  loading: boolean;
  pages: number;
  fetchNext: () => unknown;
};

export function useLoadMore({ hasNext, loading, pages, fetchNext }: Paging) {
  const [end, setEnd] = useState<Element | null>(null);

  const loadMore = useCallback(() => {
    if (hasNext && !loading) void fetchNext();
  }, [hasNext, loading, fetchNext]);

  useEffect(() => {
    if (!end || !hasNext || loading || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (seen) => {
        if (seen.some((item) => item.isIntersecting)) loadMore();
      },
      { rootMargin: `0px 0px ${window.innerHeight}px 0px` },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [end, hasNext, loading, pages, loadMore]);

  return { sentinel: setEnd, loadMore };
}
