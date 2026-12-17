"use client";
import { useQuery } from "@tanstack/react-query";
import { attemptsApi } from "@/lib/api/attempts";
import { queryKeys } from "@/lib/query-keys";

export function useAttempts(enabled = true) {
  return useQuery({ queryKey: queryKeys.attempts, queryFn: attemptsApi.listMine, enabled });
}