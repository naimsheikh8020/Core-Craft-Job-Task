// components/monitoring/MonitoringPanel.tsx
"use client";

import { Card } from "@/components/components/ui/Card";
import { Metric } from "@/components/components/ui/Metric";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { PresenceTable } from "./PresenceTable";
import { ProctorEvents } from "./ProctorEvents";
import { resultsApi } from "@/lib/api/results";
import { useToast } from "@/components/components/ui/Toast";
import { useConfirm } from "@/components/components/ui/ConfirmDialog";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

interface Props {
  examId: string;
  data: JsonRecord;
  onRefresh: () => void;
  onBack: () => void;
  onChanged: () => void;
}

export function MonitoringPanel({ examId, data, onRefresh, onBack, onChanged }: Props) {
  const presence = Array.isArray(data.presence) ? (data.presence as JsonRecord[]) : [];
  const events = Array.isArray(data.events) ? (data.events as JsonRecord[]) : [];
  const submissions = Array.isArray(data.submissions) ? (data.submissions as JsonRecord[]) : [];
  const submittedCount = presence.filter((p) => ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(String(p.attemptStatus))).length;
  const participatingCount = presence.filter((p) => p.connected && p.attemptStatus === "IN_PROGRESS").length;
  const { announce } = useToast();
  const confirm = useConfirm();

  async function grade(answerId: string, marks: number) {
    try {
      await resultsApi.gradeAnswer(answerId, marks);
      announce("success", "Written answer evaluated.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Grade failed.");
    }
  }

  async function publish() {
    const ok = await confirm({ title: "Publish results", message: "Publish all results and the merit list? Students will be able to see their results." });
    if (!ok) return;
    try {
      await resultsApi.publish(examId);
      announce("success", "Results and merit list published.");
      onChanged();
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Publish failed.");
    }
  }

  return (
    <section className="view-stack">
      <div className="detail-toolbar">
        <button className="button quiet" onClick={onBack} type="button">← Examinations</button>
        <div className="inline-actions">
          <button className="button quiet" onClick={onRefresh} type="button">Refresh monitoring</button>
          <button className="button primary" onClick={publish} type="button">Publish results</button>
        </div>
      </div>

      <div className="metrics-grid">
        <Metric label="Students joined" value={presence.length} />
        <Metric label="Currently participating" value={participatingCount} />
        <Metric label="Submitted" value={submittedCount} />
        <Metric label="Proctor signals" value={events.length} />
      </div>

      <div className="two-column">
        <Card className="table-card">
          <div className="section-heading"><div><p className="eyebrow">LIVE PRESENCE</p><h3>Student connections</h3></div></div>
          <PresenceTable presence={presence} />
        </Card>
        <Card>
          <div className="section-heading"><div><p className="eyebrow">OBSERVABLE SIGNALS</p><h3>Recent proctor events</h3></div></div>
          <ProctorEvents events={events} />
        </Card>
      </div>

      <Card className="table-card">
        <div className="section-heading"><div><p className="eyebrow">SUBMISSIONS</p><h3>Attempts and written answers</h3></div></div>
        <div className="submissions-list">
          {submissions.map((submission) => {
            const student = submission.student as JsonRecord;
            const result = submission.result as JsonRecord | null;
            const answerItems = Array.isArray(submission.answers) ? (submission.answers as JsonRecord[]) : [];
            return (
              <details className="submission-details" key={String(submission.id)}>
                <summary>
                  <strong>{String(student.name)}</strong>
                  <span>{String(student.email)}</span>
                  <span className="submission-score">
                    {result
                      ? `${String(result.obtainedMarks)} / ${String(result.totalMarks)} marks · ${Number(result.percentage).toFixed(1)}%`
                      : submission.status === "IN_PROGRESS"
                        ? "Not submitted"
                        : "Evaluation pending"}
                  </span>
                  <StatusPill value={String(submission.status)} />
                </summary>
                <div className="answer-review-list">
                  {answerItems.map((answer) => {
                    const question = answer.question as JsonRecord;
                    if (question.questionType !== "WRITTEN") return null;
                    return (
                      <div className="answer-review" key={String(answer.id)}>
                        <strong>{String(question.questionText)}</strong>
                        <p>{String(answer.writtenAnswer || "No written response.")}</p>
                        <small>Maximum {String(question.marks)} marks</small>
                        {Boolean(answer.writtenAnswer) && (
                          <form
                            className="grade-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const value = Number(new FormData(e.currentTarget).get("awardedMarks"));
                              if (answer.id) void grade(String(answer.id), value);
                            }}
                          >
                            <input
                              aria-label="Awarded marks"
                              defaultValue={Number(answer.awardedMarks || 0)}
                              max={Number(question.marks)}
                              min={0}
                              name="awardedMarks"
                              required
                              step="0.01"
                              type="number"
                            />
                            <button className="button secondary small-button" type="submit">Save grade</button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                  {!answerItems.some((a) => (a.question as JsonRecord).questionType === "WRITTEN") && (
                    <p className="muted">No written answers to evaluate.</p>
                  )}
                </div>
              </details>
            );
          })}
          {!submissions.length && <EmptyState title="No submissions yet" detail="Student submissions will appear here." />}
        </div>
      </Card>
    </section>
  );
}