"use client";
import { useQuery } from "@tanstack/react-query";
import { monitoringApi } from "@/lib/api/monitoring";
import { queryKeys } from "@/lib/query-keys";

export function useMonitoring(examId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.monitoring(examId ?? ""),
    queryFn: () => monitoringApi.get(examId!),
    enabled: Boolean(examId),
  });
}