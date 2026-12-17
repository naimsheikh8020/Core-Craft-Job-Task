// components/users/UserCreateForm.tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/components/ui/Card";
import { usersApi } from "@/lib/api/users";
import { useToast } from "@/components/components/ui/Toast";

export function UserCreateForm({ onCreated }: { onCreated: () => Promise<unknown> }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "INSTRUCTOR" as "INSTRUCTOR" | "STUDENT" });
  const [busy, setBusy] = useState(false);
  const { announce } = useToast();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await usersApi.create(form);
      announce("success", "Account created.");
      setForm({ name: "", email: "", password: "", role: "INSTRUCTOR" });
      await onCreated();
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Create failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="section-heading">
        <div><p className="eyebrow">PEOPLE MANAGEMENT</p><h3>Create an account</h3><p className="muted">Admin accounts are created only by the seed operation.</p></div>
      </div>
      <form className="inline-form" onSubmit={submit}>
        <label>Name<input maxLength={150} onChange={(e) => setForm({ ...form, name: e.target.value })} required value={form.name} /></label>
        <label>Email<input onChange={(e) => setForm({ ...form, email: e.target.value })} required type="email" value={form.email} /></label>
        <label>Temporary password<input minLength={8} onChange={(e) => setForm({ ...form, password: e.target.value })} required type="password" value={form.password} /></label>
        <label>Role
          <select onChange={(e) => setForm({ ...form, role: e.target.value as "INSTRUCTOR" | "STUDENT" })} value={form.role}>
            <option value="INSTRUCTOR">Instructor</option><option value="STUDENT">Student</option>
          </select>
        </label>
        <button className="button primary" disabled={busy} type="submit">Create account</button>
      </form>
    </Card>
  );
}