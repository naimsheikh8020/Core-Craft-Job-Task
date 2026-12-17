"use client";
import { useQuery } from "@tanstack/react-query";
import { resultsApi } from "@/lib/api/results";
import { queryKeys } from "@/lib/query-keys";

export function useResults(enabled = true) {
  return useQuery({ queryKey: queryKeys.results, queryFn: resultsApi.mine, enabled });
}