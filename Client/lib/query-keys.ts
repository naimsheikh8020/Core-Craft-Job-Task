export const queryKeys = {
  auth: ["auth"] as const,
  dashboard: ["dashboard"] as const,
  batches: (params: { page: number; search?: string; status?: string }) =>
    ["batches", params] as const,
  batch: (id: string) => ["batches", "detail", id] as const,
  users: (params: { page: number; search?: string; role?: string; isActive?: string }) =>
    ["users", params] as const,
  assignableUsers: ["users", "assignable"] as const,
  exams: (params: { page: number; search?: string; status?: string }) =>
    ["exams", params] as const,
  exam: (id: string) => ["exams", "detail", id] as const,
  attempts: ["attempts"] as const,
  results: ["results"] as const,
  monitoring: (examId: string) => ["monitoring", examId] as const,
  meritList: (examId: string) => ["merit-list", examId] as const,
};