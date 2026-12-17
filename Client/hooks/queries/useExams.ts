"use client";
import { usePaginatedQuery } from "@/hooks/usePaginatedQuery";
import { examsApi, type ExamListParams } from "@/lib/api/exams";
import { queryKeys } from "@/lib/query-keys";

export function useExams(params: ExamListParams) {
  return usePaginatedQuery(
    queryKeys.exams({ page: params.page, search: params.search, status: params.status }),
    () => examsApi.list(params),
  );
}