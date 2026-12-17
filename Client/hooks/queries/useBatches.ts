"use client";
import { usePaginatedQuery } from "@/hooks/usePaginatedQuery";
import { batchesApi, type BatchListParams } from "@/lib/api/batches";
import { queryKeys } from "@/lib/query-keys";

export function useBatches(params: BatchListParams) {
  return usePaginatedQuery(
    queryKeys.batches({ page: params.page, search: params.search, status: params.status }),
    () => batchesApi.list(params),
  );
}