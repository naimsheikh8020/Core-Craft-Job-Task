// BatchCreateForm.tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/components/ui/Card";
import { batchesApi } from "@/lib/api/batches";
import { useToast } from "@/components/components/ui/Toast";

export function BatchCreateForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [form, setForm] = useState({ name: "", code: "", description: "", status: "ACTIVE" });
  const [busy, setBusy] = useState(false);
  const { announce } = useToast();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await batchesApi.create(form);
      announce("success", "Batch created.");
      setForm({ name: "", code: "", description: "", status: "ACTIVE" });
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
        <div><p className="eyebrow">ACADEMIC STRUCTURE</p><h3>Create a batch</h3></div>
      </div>
      <form className="inline-form batch-create-form" onSubmit={submit}>
        <label>Batch name<input maxLength={150} onChange={(e) => setForm({ ...form, name: e.target.value })} required value={form.name} /></label>
        <label>Unique code<input maxLength={50} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required value={form.code} /></label>
        <label>Status
          <select onChange={(e) => setForm({ ...form, status: e.target.value })} value={form.status}>
            <option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label className="grow">Description<input onChange={(e) => setForm({ ...form, description: e.target.value })} value={form.description} /></label>
        <button className="button primary" disabled={busy} type="submit">Create batch</button>
      </form>
    </Card>
  );
}