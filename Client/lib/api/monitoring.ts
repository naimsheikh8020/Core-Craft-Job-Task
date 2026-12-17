import { http } from "../http";
import type { JsonRecord } from "../types";

export const monitoringApi = {
  get: (examId: string) =>
    http.get<{ data: JsonRecord }>(`/exams/${examId}/monitoring`).then((r) => r.data.data),
};