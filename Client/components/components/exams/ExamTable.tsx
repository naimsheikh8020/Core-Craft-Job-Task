// components/exams/ExamTable.tsx
import { StatusPill } from "@/components/components/ui/StatusPill";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { Exam, JsonRecord, UserRole } from "@/lib/types";

export function ExamTable({
  exams, role, onOpen, onMonitor, onStart, onStatus,
}: {
  exams: Exam[];
  role: UserRole;
  onOpen: (exam: Exam) => void;
  onMonitor: (exam: Exam) => void;
  onStart: (exam: Exam) => void;
  onStatus: (exam: Exam, status: "SCHEDULED" | "LIVE" | "CANCELLED") => void;
}) {
  if (!exams.length) return <EmptyState title="No examinations found" detail="Create an exam or adjust your filters." />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Examination</th><th>Batch</th><th>Schedule</th><th>Status</th><th>Questions</th><th>Marks</th><th>Action</th></tr></thead>
        <tbody>
          {exams.map((exam) => (
            <tr key={exam.id}>
              <td><strong>{exam.title}</strong><small>{exam.description || "No description"}</small></td>
              <td>{exam.batch?.name || "—"}</td>
              <td>{formatDate(exam.startTime)}</td>
              <td><StatusPill value={exam.status} /></td>
              <td>{Number((exam as JsonRecord)._count && ((exam as JsonRecord)._count as JsonRecord).questions || exam.questions?.length || 0)}</td>
              <td>{String(exam.totalMarks)}</td>
              <td>
                <div className="table-actions">
                  {role === "STUDENT" ? (
                    <button
                      className="button primary small-button"
                      disabled={!["LIVE", "SCHEDULED"].includes(exam.status)}
                      onClick={() => (exam.status === "LIVE" ? onStart(exam) : onOpen(exam))}
                      type="button"
                    >
                      {exam.status === "LIVE" ? "Start / resume" : "View instructions"}
                    </button>
                  ) : (
                    <>
                      <button className="button quiet small-button" onClick={() => onOpen(exam)} type="button">Manage</button>
                      {exam.status === "SCHEDULED" && (
                        <button className="button primary small-button" onClick={() => onStatus(exam, "LIVE")} type="button">Start Live Exam</button>
                      )}
                      {["LIVE", "SCHEDULED", "COMPLETED"].includes(exam.status) && (
                        <button className="button secondary small-button" onClick={() => onMonitor(exam)} type="button">
                          {exam.status === "COMPLETED" ? "Review" : "Monitor"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}