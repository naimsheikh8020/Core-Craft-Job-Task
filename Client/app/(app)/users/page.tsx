// app/(app)/users/page.tsx
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useUsers } from "@/hooks/queries/useUsers";
import { Card } from "@/components/components/ui/Card";
import { Pagination } from "@/components/components/ui/Pagination";
import { UserCreateForm } from "@/components/components/users/UserCreateForm";
import { UserTable } from "@/components/components/users/UserTable";
import { usersApi } from "@/lib/api/users";
import { useToast } from "@/components/components/ui/Toast";
import { queryKeys } from "@/lib/query-keys";

export default function UsersPage() {
  const { user } = useAuth();
  const { announce } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const { data: users, pages, isLoading, refetch } = useUsers(
    { page, search: search.trim(), role: roleFilter, isActive: statusFilter },
    user?.role === "ADMIN",
  );

  async function toggle(record: import("@/lib/types").User) {
    try {
      const updated = await usersApi.toggleStatus(record.id, !record.isActive);
      announce("success", `Account ${updated.isActive ? "activated" : "deactivated"}.`);
      await refetch();
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Toggle failed.");
    }
  }

  if (!user || user.role !== "ADMIN") return null;

  return (
    <section className="view-stack">
      <UserCreateForm onCreated={() => queryClient.invalidateQueries({ queryKey: ["users"] })} />
      <Card className="table-card">
        <div className="section-heading">
          <div><p className="eyebrow">USER DIRECTORY</p><h3>Students and instructors</h3></div>
          <div className="directory-filters">
            <select aria-label="Filter by role" onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} value={roleFilter}>
              <option value="">All roles</option><option value="STUDENT">Students</option><option value="INSTRUCTOR">Instructors</option>
            </select>
            <select aria-label="Filter by account status" onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} value={statusFilter}>
              <option value="">All account statuses</option><option value="true">Active</option><option value="false">Inactive</option>
            </select>
            <div className="search-box compact">
              <span>⌕</span>
              <input aria-label="Search users" onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Name or email" value={search} />
            </div>
          </div>
        </div>
        {isLoading ? <p className="muted">Loading users…</p> : (
          <>
            <UserTable users={users} onToggle={toggle} />
            <Pagination page={page} pages={pages} onChange={setPage} />
          </>
        )}
      </Card>
    </section>
  );
}