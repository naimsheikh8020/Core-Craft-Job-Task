import { http } from "../http";
import type { PaginatedMeta, User } from "../types";

export interface UserListParams {
  page: number;
  pageSize?: number;
  search?: string;
  role?: string;
  isActive?: string;
}

export const usersApi = {
  list: (params: UserListParams) =>
    http
      .get<{ data: User[]; meta?: PaginatedMeta }>("/admin/users", {
        params: {
          page: params.page,
          pageSize: params.pageSize ?? 20,
          search: params.search,
          role: params.role,
          isActive: params.isActive,
        },
      })
      .then((r) => r.data),
  create: (body: { name: string; email: string; password: string; role: string }) =>
    http.post<{ data: User }>("/admin/users", body).then((r) => r.data.data),
  toggleStatus: (id: string, isActive: boolean) =>
    http.patch<{ data: User }>(`/admin/users/${id}/status`, { isActive }).then((r) => r.data.data),
};