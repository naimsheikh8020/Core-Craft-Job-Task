"use client";

import { useQuery } from "@tanstack/react-query";
import type { PaginatedMeta } from "@/lib/types";

interface PaginatedResult<T> {
  data: T[];
  meta?: PaginatedMeta;
}

/**
 * Wraps a TanStack Query call for paginated list endpoints.
 * Returns { data, meta, isLoading, error, refetch }.
 */
export function usePaginatedQuery<T>(
  queryKey: readonly unknown[],
  fetcher: () => Promise<PaginatedResult<T>>,
  options: { enabled?: boolean } = {},
) {
  const query = useQuery({
    queryKey,
    queryFn: fetcher,
    enabled: options.enabled ?? true,
  });
  return {
    data: query.data?.data ?? [],
    meta: query.data?.meta,
    pages: Number(query.data?.meta?.totalPages || 1),
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error instanceof Error ? query.error.message : null,
    refetch: query.refetch,
  };
}