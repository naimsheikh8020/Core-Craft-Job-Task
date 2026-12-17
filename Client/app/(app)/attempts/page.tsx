"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useAttempts } from "@/hooks/queries/useAttempts";
import { Card } from "@/components/components/ui/Card";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { formatDate } from "@/lib/format";
import { attemptsApi } from "@/lib/api/attempts";
import { useToast } from "@/components/components/ui/Toast";
import type { Exam, JsonRecord } from "@/lib/types";

export default function AttemptsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { announce } = useToast();
  const { data: attempts = [], isLoading } = useAttempts(user?.role === "STUDENT");

  async function open(item: JsonRecord) {
    const exam = item.exam as Exam;
    if (item.status === "IN_PROGRESS" && user?.role === "STUDENT") {
      try {
        const attempt = await attemptsApi.start(exam.id);
        router.push(`/exam/${attempt.id}`);
      } catch (e) {
        announce("error", e instanceof Error ? e.message : "Could not resume attempt.");
      }
    } else {
      router.push(`/exams/${exam.id}`);
    }
  }

  if (isLoading) return <p className="muted">Loading history…</p>;

  return (
    <Card className="table-card">
      <div className="section-heading"><div><p className="eyebrow">YOUR EXAMS</p><h3>Examination history</h3></div></div>
      {attempts.length === 0 ? (
        <EmptyState title="No exam history" detail="Your attempts will appear here." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Examination</th><th>Batch</th><th>Attempt started</th><th>Status</th><th>Result</th><th /></tr></thead>
            <tbody>
              {attempts.map((item) => {
                const exam = item.exam as JsonRecord;
                const result = item.result as JsonRecord | null;
                return (
                  <tr key={String(item.id)}>
                    <td><strong>{String(exam.title)}</strong></td>
                    <td>{String((exam.batch as JsonRecord | undefined)?.name || "—")}</td>
                    <td>{formatDate(item.startedAt)}</td>
                    <td><StatusPill value={String(item.status)} /></td>
                    <td>{result ? `${Number(result.percentage).toFixed(1)}%` : "Not published"}</td>
                    <td>
                      <button className="button quiet small-button" onClick={() => open(item)} type="button">
                        {item.status === "IN_PROGRESS" ? "Resume" : "View exam"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}