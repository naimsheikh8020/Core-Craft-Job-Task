// QuestionList.tsx
"use client";

import { EmptyState } from "@/components/components/ui/EmptyState";
import { questionsApi } from "@/lib/api/questions";
import { useToast } from "@/components/components/ui/Toast";
import { useConfirm } from "@/components/components/ui/ConfirmDialog";
import type { Exam, ExamQuestion, UserRole } from "@/lib/types";

export function QuestionList({ exam, role, onChanged }: { exam: Exam; role: UserRole; onChanged: () => void }) {
  const { announce } = useToast();
  const confirm = useConfirm();
  const isManager = role !== "STUDENT";
  const questions = exam.questions || [];
  if (!questions.length) return <EmptyState title="No questions added" detail="Add questions before publishing this exam." />;

  async function move(question: ExamQuestion, direction: -1 | 1) {
    const list = [...questions];
    const idx = list.findIndex((q) => q.id === question.id);
    const next = idx + direction;
    if (idx < 0 || next < 0 || next >= list.length) return;
    [list[idx], list[next]] = [list[next], list[idx]];
    try {
      await questionsApi.reorder(exam.id, list.map((q) => q.id));
      announce("success", "Question order updated.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Reorder failed.");
    }
  }

  async function remove(questionId: string) {
    const ok = await confirm({ title: "Delete question", message: "Delete this question?" });
    if (!ok) return;
    try {
      await questionsApi.remove(questionId);
      announce("success", "Question deleted.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Delete failed.");
    }
  }

  async function edit(question: ExamQuestion) {
    const questionText = window.prompt("Edit question text", question.questionText);
    if (questionText === null || questionText.trim() === "") return;
    const marksInput = window.prompt("Question marks", String(question.marks));
    if (marksInput === null) return;
    const marks = Number(marksInput);
    if (!Number.isInteger(marks) || marks < 1) {
      announce("error", "Question marks must be a whole number greater than zero.");
      return;
    }
    const payload: Record<string, unknown> = { questionText: questionText.trim(), marks };
    if (question.questionType === "MCQ") {
      const negativeInput = window.prompt("Negative marks (enter 0 for none)", String(question.negativeMarks || 0));
      if (negativeInput === null) return;
      const negativeMarks = Number(negativeInput);
      if (!Number.isInteger(negativeMarks) || negativeMarks < 0) {
        announce("error", "Negative marks must be a whole number or zero.");
        return;
      }
      const options = [...question.options];
      while (options.length < 4) options.push({ id: "", optionText: "", position: options.length + 1 });
      const optionTexts: string[] = [];
      for (let i = 0; i < 4; i++) {
        const text = window.prompt(`Option ${String.fromCharCode(65 + i)}`, options[i].optionText);
        if (text === null || !text.trim()) return;
        optionTexts.push(text.trim());
      }
      const oldIdx = question.options.findIndex((o) => o.isCorrect);
      const correctLetter = window.prompt("Correct option (A, B, C, or D)", String.fromCharCode(65 + Math.max(0, oldIdx)));
      if (correctLetter === null) return;
      const correctIdx = "ABCD".indexOf(correctLetter.trim().toUpperCase());
      if (correctIdx < 0) {
        announce("error", "Correct option must be A, B, C, or D.");
        return;
      }
      payload.options = optionTexts.map((text, i) => ({ optionText: text, isCorrect: i === correctIdx }));
      payload.negativeMarks = negativeMarks;
    }
    try {
      await questionsApi.update(question.id, payload);
      announce("success", "Question updated.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Update failed.");
    }
  }

  return (
    <div className="question-list">
      {questions.map((question, index) => (
        <div className="question-summary" key={question.id}>
          <span className="question-number">{index + 1}</span>
          <div className="grow">
            <strong>{question.questionText}</strong>
            <small>{question.questionType} · {String(question.marks)} marks</small>
            {question.options.map((option) => (
              <small className="option-summary" key={option.id}>
                {option.isCorrect ? "✓ " : "○ "}{option.optionText}
              </small>
            ))}
          </div>
          {isManager && exam.status === "DRAFT" && (
            <div className="question-actions">
              <button className="button quiet small-button" disabled={index === 0} onClick={() => move(question, -1)} type="button">↑</button>
              <button className="button quiet small-button" disabled={index === questions.length - 1} onClick={() => move(question, 1)} type="button">↓</button>
              <button className="button quiet small-button" onClick={() => edit(question)} type="button">Edit</button>
              <button className="icon-button danger-text" onClick={() => remove(question.id)} type="button">×</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}