"use client";

import { useConfirm } from "@/components/components/ui/ConfirmDialog";
import { Card } from "@/components/components/ui/Card";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { QuestionList } from "./QuestionList";
import { QuestionEditor } from "./QuestionEditor";
import { examsApi } from "@/lib/api/exams";
import { resultsApi } from "@/lib/api/results";
import { useToast } from "@/components/components/ui/Toast";
import { formatDate, toInputDate } from "@/lib/format";
import type { Exam, UserRole } from "@/lib/types";

interface Props {
  exam: Exam;
  role: UserRole;
  onBack: () => void;
  onChanged: () => void;
  onStart: () => void;
  onMonitor: () => void;
  onMeritList: () => void;
}

export function ExamDetail({ exam, role, onBack, onChanged, onStart, onMonitor, onMeritList }: Props) {
  const confirm = useConfirm();
  const { announce } = useToast();
  const isManager = role !== "STUDENT";

  async function setStatus(status: "SCHEDULED" | "LIVE" | "CANCELLED") {
    const msg =
      status === "SCHEDULED"
        ? "Schedule this exam? Students will see it according to the schedule."
        : status === "LIVE"
          ? "Start this examination now? The server will begin the timer."
          : "Cancel this examination?";
    const ok = await confirm({ title: "Confirm", message: msg });
    if (!ok) return;
    try {
      await examsApi.setStatus(exam.id, status);
      announce("success", status === "LIVE" ? "The examination is now live." : `Examination ${status.toLowerCase()}.`);
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Status update failed.");
    }
  }

  async function publish() {
    const ok = await confirm({ title: "Publish results", message: "Publish all results and the merit list? Students will be able to see their results." });
    if (!ok) return;
    try {
      await resultsApi.publish(exam.id);
      announce("success", "Results and merit list published.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Publish failed.");
    }
  }

  async function saveExam(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await examsApi.update(exam.id, {
        title: String(fd.get("title") || ""),
        description: String(fd.get("description") || ""),
        instructions: String(fd.get("instructions") || ""),
        startTime: new Date(String(fd.get("startTime"))).toISOString(),
        endTime: new Date(String(fd.get("endTime"))).toISOString(),
        durationSeconds: Number(fd.get("durationMinutes")) * 60,
        totalMarks: Number(fd.get("totalMarks")),
        passingMarks: Number(fd.get("passingMarks")),
      });
      announce("success", "Examination updated.");
      onChanged();
    } catch (err) {
      announce("error", err instanceof Error ? err.message : "Update failed.");
    }
  }

  return (
    <section className="view-stack">
      <div className="detail-toolbar">
        <button className="button quiet" onClick={onBack} type="button">← Examinations</button>
        <div className="inline-actions">
          {isManager && exam.publishedAt && (
            <button className="button quiet" onClick={onMeritList} type="button">View leaderboard</button>
          )}
          {isManager && exam.status === "DRAFT" && (
            <button className="button primary" onClick={() => setStatus("SCHEDULED")} type="button">Schedule exam</button>
          )}
          {isManager && exam.status === "SCHEDULED" && (
            <button className="button primary" onClick={() => setStatus("LIVE")} type="button">Start Live Exam</button>
          )}
          {isManager && ["LIVE", "SCHEDULED", "COMPLETED"].includes(exam.status) && (
            <button className="button secondary" onClick={onMonitor} type="button">
              {exam.status === "COMPLETED" ? "Review submissions" : "Live monitoring"}
            </button>
          )}
          {isManager && exam.status === "COMPLETED" && !exam.publishedAt && (
            <button className="button primary" onClick={publish} type="button">Publish results</button>
          )}
          {!isManager && (
            <button className="button primary" onClick={onStart} type="button">Start / resume exam</button>
          )}
          {isManager && ["DRAFT", "SCHEDULED"].includes(exam.status) && (
            <button className="button danger-outline" onClick={() => setStatus("CANCELLED")} type="button">Cancel exam</button>
          )}
        </div>
      </div>

      <div className="exam-detail-grid">
        <Card>
          <div className="section-heading">
            <div><p className="eyebrow">EXAM OVERVIEW</p><h2>{exam.title}</h2></div>
            <StatusPill value={exam.status} />
          </div>
          <p className="muted">{exam.description || "No description provided."}</p>
          <div className="exam-facts">
            <div><span>Batch</span><strong>{exam.batch?.name}</strong></div>
            <div><span>Starts</span><strong>{formatDate(exam.startTime)}</strong></div>
            <div><span>Ends</span><strong>{formatDate(exam.endTime)}</strong></div>
            <div><span>Duration</span><strong>{Math.ceil(exam.durationSeconds / 60)} minutes</strong></div>
            <div><span>Total marks</span><strong>{String(exam.totalMarks)}</strong></div>
            <div><span>Passing marks</span><strong>{String(exam.passingMarks)}</strong></div>
          </div>
          <h4>Instructions</h4>
          <p className="instruction-text">{exam.instructions || "No additional instructions."}</p>
          {isManager && ["DRAFT", "SCHEDULED"].includes(exam.status) && (
            <details className="edit-exam-details">
              <summary>Edit examination details</summary>
              <form className="form-grid" onSubmit={saveExam}>
                <label className="span-two">Title<input defaultValue={exam.title} maxLength={200} name="title" required /></label>
                <label>Start time<input defaultValue={toInputDate(new Date(exam.startTime))} name="startTime" required type="datetime-local" /></label>
                <label>End time<input defaultValue={toInputDate(new Date(exam.endTime))} name="endTime" required type="datetime-local" /></label>
                <label>Duration (minutes)<input defaultValue={Math.ceil(exam.durationSeconds / 60)} min={1} name="durationMinutes" required type="number" /></label>
                <label>Total marks<input defaultValue={Number(exam.totalMarks)} min={1} name="totalMarks" required type="number" /></label>
                <label>Passing marks<input defaultValue={Number(exam.passingMarks)} min={0} name="passingMarks" required type="number" /></label>
                <label className="span-two">Description<textarea defaultValue={exam.description || ""} name="description" rows={2} /></label>
                <label className="span-two">Instructions<textarea defaultValue={exam.instructions || ""} name="instructions" rows={2} /></label>
                <div className="span-two form-actions">
                  <button className="button secondary" type="submit">Save exam details</button>
                </div>
              </form>
            </details>
          )}
        </Card>

        <Card>
          <div className="section-heading">
            <div><p className="eyebrow">QUESTION SET</p><h3>{(exam.questions || []).length} questions</h3></div>
          </div>
          <QuestionList exam={exam} role={role} onChanged={onChanged} />
        </Card>
      </div>

      {isManager && exam.status === "DRAFT" && <QuestionEditor examId={exam.id} onCreated={onChanged} />}
    </section>
  );
}