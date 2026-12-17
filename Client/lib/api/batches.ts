import { http } from "../http";
import type { Batch, PaginatedMeta, User } from "../types";

export interface BatchListParams {
  page: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export const batchesApi = {
  list: (params: BatchListParams) =>
    http
      .get<{ data: Batch[]; meta?: PaginatedMeta }>("/batches", {
        params: { page: params.page, pageSize: params.pageSize ?? 20, search: params.search, status: params.status },
      })
      .then((r) => r.data),
  get: (id: string) => http.get<{ data: Batch }>(`/batches/${id}`).then((r) => r.data.data),
  create: (body: Record<string, unknown>) =>
    http.post<{ data: Batch }>("/batches", body).then((r) => r.data.data),
  update: (id: string, body: Record<string, unknown>) =>
    http.patch<{ data: Batch }>(`/batches/${id}`, body).then((r) => r.data.data),
  assign: (id: string, role: "students" | "instructors", userIds: string[]) =>
    http.put<{ data: Batch }>(`/batches/${id}/${role}`, { userIds }).then((r) => r.data.data),
  remove: (id: string) => http.delete(`/batches/${id}`).then(() => null),
  assignableUsers: () => {
    // Paginate all users (used when selecting a batch as admin)
    const collected: User[] = [];
    const fetchPage = (page: number): Promise<User[]> =>
      http
        .get<{ data: User[]; meta?: PaginatedMeta }>("/admin/users", {
          params: { page, pageSize: 100 },
        })
        .then((r) => {
          collected.push(...r.data.data);
          const totalPages = Number(r.data.meta?.totalPages || 1);
          return page < totalPages ? fetchPage(page + 1) : collected;
        });
    return fetchPage(1);
  },
};