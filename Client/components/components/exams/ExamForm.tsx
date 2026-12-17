// components/exams/ExamForm.tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/components/ui/Card";
import { examsApi } from "@/lib/api/exams";
import { useToast } from "@/components/components/ui/Toast";
import { toInputDate } from "@/lib/format";
import type { Batch, Exam } from "@/lib/types";

export function ExamForm({ batches, onCreated }: { batches: Batch[]; onCreated: (exam: Exam) => void }) {
  const { announce } = useToast();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    return {
      title: "",
      batchId: "",
      description: "",
      instructions: "",
      startTime: toInputDate(start),
      endTime: toInputDate(new Date(start.getTime() + 60 * 60 * 1000)),
      durationSeconds: 3600,
      totalMarks: 100,
      passingMarks: 40,
    };
  });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const exam = await examsApi.create({
        ...form,
        startTime: new Date(form.startTime).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
        durationSeconds: Number(form.durationSeconds),
        totalMarks: Number(form.totalMarks),
        passingMarks: Number(form.passingMarks),
      });
      announce("success", "Examination created.");
      onCreated(exam);
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Create failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="section-heading"><div><p className="eyebrow">EXAM AUTHORING</p><h3>Create a draft examination</h3></div></div>
      <form className="form-grid" onSubmit={submit}>
        <label className="span-two">Title<input maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} required value={form.title} /></label>
        <label>Batch
          <select onChange={(e) => setForm({ ...form, batchId: e.target.value })} required value={form.batchId}>
            <option value="">Select a batch</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}
          </select>
        </label>
        <label>Duration (minutes)
          <input min={1} onChange={(e) => setForm({ ...form, durationSeconds: Number(e.target.value) * 60 })} required type="number" value={Math.round(form.durationSeconds / 60)} />
        </label>
        <label>Start time<input onChange={(e) => setForm({ ...form, startTime: e.target.value })} required type="datetime-local" value={form.startTime} /></label>
        <label>End time<input onChange={(e) => setForm({ ...form, endTime: e.target.value })} required type="datetime-local" value={form.endTime} /></label>
        <label>Total marks<input min={1} onChange={(e) => setForm({ ...form, totalMarks: Number(e.target.value) })} required type="number" value={form.totalMarks} /></label>
        <label>Passing marks<input min={0} onChange={(e) => setForm({ ...form, passingMarks: Number(e.target.value) })} required type="number" value={form.passingMarks} /></label>
        <label className="span-two">Description<textarea onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} value={form.description} /></label>
        <label className="span-two">Instructions<textarea onChange={(e) => setForm({ ...form, instructions: e.target.value })} rows={2} value={form.instructions} /></label>
        <div className="span-two form-actions">
          <button className="button primary" disabled={busy} type="submit">Save draft and add questions</button>
        </div>
      </form>
    </Card>
  );
}