import { http } from "../http";
import type { Exam, PaginatedMeta } from "../types";

export interface ExamListParams {
  page: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export const examsApi = {
  list: (params: ExamListParams) =>
    http
      .get<{ data: Exam[]; meta?: PaginatedMeta }>("/exams", {
        params: {
          page: params.page,
          pageSize: params.pageSize ?? 20,
          search: params.search,
          status: params.status,
        },
      })
      .then((r) => r.data),
  get: (id: string) => http.get<{ data: Exam }>(`/exams/${id}`).then((r) => r.data.data),
  create: (body: Record<string, unknown>) =>
    http.post<{ data: Exam }>("/exams", body).then((r) => r.data.data),
  update: (id: string, body: Record<string, unknown>) =>
    http.patch<{ data: Exam }>(`/exams/${id}`, body).then((r) => r.data.data),
  setStatus: (id: string, status: "SCHEDULED" | "LIVE" | "CANCELLED") =>
    http.post<{ data: Exam }>(`/exams/${id}/status`, { status }).then((r) => r.data.data),
};