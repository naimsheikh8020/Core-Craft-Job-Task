import { http } from "../http";
import type { ExamQuestion } from "../types";

export const questionsApi = {
  create: (examId: string, body: Record<string, unknown>) =>
    http.post<{ data: ExamQuestion }>(`/questions/exams/${examId}`, body).then((r) => r.data.data),
  update: (questionId: string, body: Record<string, unknown>) =>
    http.patch<{ data: ExamQuestion }>(`/questions/${questionId}`, body).then((r) => r.data.data),
  remove: (questionId: string) => http.delete(`/questions/${questionId}`).then(() => null),
  reorder: (examId: string, questionIds: string[]) =>
    http
      .put<{ data: ExamQuestion[] }>(`/questions/exams/${examId}/order`, { questionIds })
      .then((r) => r.data.data),
};