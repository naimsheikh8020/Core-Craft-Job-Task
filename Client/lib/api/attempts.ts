import { http } from "../http";
import type { Attempt, AnswerValue, JsonRecord } from "../types";

export const attemptsApi = {
  listMine: () => http.get<{ data: JsonRecord[] }>("/submissions/mine").then((r) => r.data.data),
  start: (examId: string) =>
    http.post<{ data: Attempt }>(`/submissions/exams/${examId}/start`).then((r) => r.data.data),
  saveAnswer: (attemptId: string, body: AnswerValue & { questionId: string; clientRevision: number }) =>
    http.post(`/submissions/attempts/${attemptId}/answers`, body).then(() => null),
  submit: (attemptId: string) =>
    http.post<{ data: JsonRecord }>(`/submissions/attempts/${attemptId}/submit`).then((r) => r.data.data),
};