// QuestionEditor.tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/components/ui/Card";
import { questionsApi } from "@/lib/api/questions";
import { useToast } from "@/components/components/ui/Toast";

interface FormState {
  questionText: string;
  questionType: "MCQ" | "WRITTEN";
  marks: number;
  negativeMarks: number;
  options: { optionText: string; isCorrect: boolean }[];
}

const initialForm: FormState = {
  questionText: "",
  questionType: "MCQ",
  marks: 1,
  negativeMarks: 0,
  options: [
    { optionText: "", isCorrect: true },
    { optionText: "", isCorrect: false },
    { optionText: "", isCorrect: false },
    { optionText: "", isCorrect: false },
  ],
};

export function QuestionEditor({ examId, onCreated }: { examId: string; onCreated: () => void }) {
  const [form, setForm] = useState<FormState>(initialForm);
  const [busy, setBusy] = useState(false);
  const { announce } = useToast();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!Number.isInteger(form.marks) || form.marks < 1) {
      announce("error", "Question marks must be a whole number greater than zero.");
      return;
    }
    if (form.questionType === "MCQ" && (!Number.isInteger(form.negativeMarks) || form.negativeMarks < 0)) {
      announce("error", "Negative marks must be a whole number or zero.");
      return;
    }
    const options = form.questionType === "MCQ"
      ? form.options.map((o) => ({ ...o, optionText: o.optionText.trim() }))
      : [];
    if (
      form.questionType === "MCQ" &&
      (options.length !== 4 || options.some((o) => !o.optionText) || options.filter((o) => o.isCorrect).length !== 1)
    ) {
      announce("error", "Enter all four options and select exactly one correct answer.");
      return;
    }
    setBusy(true);
    try {
      await questionsApi.create(examId, {
        ...form,
        marks: Number(form.marks),
        negativeMarks: form.questionType === "MCQ" ? Number(form.negativeMarks) : 0,
        options,
      });
      announce("success", "Question added.");
      setForm((c) => ({ ...c, questionText: "", options: c.options.map((o) => ({ ...o, optionText: "" })) }));
      onCreated();
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Create failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="section-heading"><div><p className="eyebrow">QUESTION EDITOR</p><h3>Add a question</h3></div></div>
      <form className="form-grid" onSubmit={submit}>
        <label className="span-two">Question
          <input maxLength={20000} onChange={(e) => setForm({ ...form, questionText: e.target.value })} required value={form.questionText} />
        </label>
        <label>Type
          <select onChange={(e) => setForm({ ...form, questionType: e.target.value as "MCQ" | "WRITTEN" })} value={form.questionType}>
            <option value="MCQ">Multiple choice</option><option value="WRITTEN">Written response</option>
          </select>
        </label>
        <label>Marks
          <input min={1} step={1} onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })} required type="number" value={form.marks} />
        </label>
        {form.questionType === "MCQ" && (
          <>
            <label>Negative marks
              <input min={0} step={1} onChange={(e) => setForm({ ...form, negativeMarks: Number(e.target.value) })} type="number" value={form.negativeMarks} />
            </label>
            <div className="span-two option-editor">
              {form.options.map((option, index) => (
                <div className="option-edit-row" key={index}>
                  <input
                    aria-label={`Option ${index + 1}`}
                    onChange={(e) => setForm({
                      ...form,
                      options: form.options.map((item, i) => i === index ? { ...item, optionText: e.target.value } : item),
                    })}
                    placeholder={`Option ${index + 1}`}
                    required
                    value={option.optionText}
                  />
                  <label className="radio-label">
                    <input
                      checked={option.isCorrect}
                      name="correct-option"
                      onChange={() => setForm({
                        ...form,
                        options: form.options.map((item, i) => ({ ...item, isCorrect: i === index })),
                      })}
                      required
                      type="radio"
                    /> Correct
                  </label>
                </div>
              ))}
            </div>
          </>
        )}
        <div className="span-two form-actions">
          <button className="button primary" disabled={busy} type="submit">Add question</button>
        </div>
      </form>
    </Card>
  );
}