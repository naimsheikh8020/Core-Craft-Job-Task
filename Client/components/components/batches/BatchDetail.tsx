// BatchDetail.tsx
"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/components/ui/Card";
import { batchesApi } from "@/lib/api/batches";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@/components/components/ui/Toast";
import { useConfirm } from "@/components/components/ui/ConfirmDialog";
import type { Batch, User, UserRole } from "@/lib/types";

interface Props {
  batch: Batch;
  role: UserRole;
  onSaved: (batch: Batch) => void;
  onDeleted: () => void;
  onClose: () => void;
}

export function BatchDetail({ batch, role, onSaved, onDeleted, onClose }: Props) {
  const { announce } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);

  const { data: assignableUsers = [] } = useQuery({
    queryKey: queryKeys.assignableUsers,
    queryFn: batchesApi.assignableUsers,
    enabled: role === "ADMIN",
  });

  const activeUsers: User[] = assignableUsers.filter((u) => u.isActive);
  const assignedStudents = new Set((batch.students || []).map((s) => s.student.id));
  const assignedInstructors = new Set((batch.instructors || []).map((i) => i.instructor.id));

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const updated = await batchesApi.update(batch.id, {
        name: String(fd.get("name") || ""),
        code: String(fd.get("code") || ""),
        description: String(fd.get("description") || ""),
        status: String(fd.get("status") || "ACTIVE"),
      });
      announce("success", "Batch updated.");
      onSaved(updated);
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function assign(roleKey: "students" | "instructors", e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const userIds = fd.getAll("userId").map(String);
    setBusy(true);
    try {
      const updated = await batchesApi.assign(batch.id, roleKey, userIds);
      announce("success", "Batch assignments saved.");
      onSaved(updated);
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Assignment failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = await confirm({ title: "Delete batch", message: `Delete batch ${batch.name}? Batches with exams cannot be deleted.` });
    if (!ok) return;
    setBusy(true);
    try {
      await batchesApi.remove(batch.id);
      announce("success", "Batch deleted.");
      onDeleted();
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="batch-detail">
      <div className="section-heading">
        <div><p className="eyebrow">BATCH DETAILS</p><h3>{batch.name}</h3></div>
        <button className="icon-button" onClick={onClose} type="button">×</button>
      </div>
      <p className="muted">Code {batch.code} · {batch._count?.students ?? batch.students?.length ?? 0} learners</p>

      {role === "ADMIN" ? (
        <>
          <form className="form-stack compact-form" onSubmit={save}>
            <label>Name<input defaultValue={batch.name} name="name" required /></label>
            <label>Code<input defaultValue={batch.code} name="code" required /></label>
            <label>Description<textarea defaultValue={String(batch.description || "")} name="description" rows={2} /></label>
            <label>Status
              <select defaultValue={batch.status} name="status">
                <option value="DRAFT">Draft</option><option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option><option value="ARCHIVED">Archived</option>
              </select>
            </label>
            <button className="button primary" disabled={busy} type="submit">Save changes</button>
          </form>

          <form className="form-stack compact-form assignment-form" onSubmit={(e) => assign("instructors", e)}>
            <label>Assign instructors
              <select defaultValue={[...assignedInstructors]} multiple name="userId" size={Math.min(4, Math.max(2, activeUsers.filter((u) => u.role === "INSTRUCTOR").length))}>
                {activeUsers.filter((u) => u.role === "INSTRUCTOR").map((u) => (
                  <option key={u.id} value={u.id}>{u.name} · {u.email}</option>
                ))}
              </select>
            </label>
            <button className="button secondary" disabled={busy} type="submit">Save instructors</button>
          </form>

          <form className="form-stack compact-form assignment-form" onSubmit={(e) => assign("students", e)}>
            <label>Assign students
              <select defaultValue={[...assignedStudents]} multiple name="userId" size={Math.min(6, Math.max(2, activeUsers.filter((u) => u.role === "STUDENT").length))}>
                {activeUsers.filter((u) => u.role === "STUDENT").map((u) => (
                  <option key={u.id} value={u.id}>{u.name} · {u.email}</option>
                ))}
              </select>
            </label>
            <button className="button secondary" disabled={busy} type="submit">Save students</button>
          </form>

          <button className="button danger-outline wide" onClick={remove} type="button">Delete batch</button>
        </>
      ) : (
        <div className="people-list">
          {(batch.instructors || []).map((item) => (
            <div className="mini-row" key={item.instructor.id}>
              <div className="avatar small-avatar">{item.instructor.name.slice(0, 1)}</div>
              <div><strong>{item.instructor.name}</strong><small>Instructor</small></div>
            </div>
          ))}
          {role === "INSTRUCTOR" && (batch.students || []).map((item) => (
            <div className="mini-row" key={item.student.id}>
              <div className="avatar small-avatar">{item.student.name.slice(0, 1)}</div>
              <div><strong>{item.student.name}</strong><small>{item.student.email}</small></div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}