"use client";
import { usePaginatedQuery } from "@/hooks/usePaginatedQuery";
import { usersApi, type UserListParams } from "@/lib/api/users";
import { queryKeys } from "@/lib/query-keys";

export function useUsers(params: UserListParams, enabled = true) {
  return usePaginatedQuery(
    queryKeys.users({ page: params.page, search: params.search, role: params.role, isActive: params.isActive }),
    () => usersApi.list(params),
    { enabled },
  );
}