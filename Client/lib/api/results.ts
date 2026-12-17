import { http } from "../http";
import type { JsonRecord } from "../types";

export const resultsApi = {
  mine: () => http.get<{ data: JsonRecord[] }>("/results/mine").then((r) => r.data.data),
  gradeAnswer: (answerId: string, awardedMarks: number) =>
    http.patch<{ data: JsonRecord }>(`/results/answers/${answerId}`, { awardedMarks }).then((r) => r.data.data),
  publish: (examId: string) =>
    http.post<{ data: JsonRecord }>(`/results/exams/${examId}/publish`, {}).then((r) => r.data.data),
  meritList: (examId: string) =>
    http.get<{ data: JsonRecord }>(`/results/exams/${examId}/merit-list`).then((r) => r.data.data),
};