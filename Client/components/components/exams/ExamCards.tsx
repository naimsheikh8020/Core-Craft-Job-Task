import Link from "next/link";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { formatDate } from "@/lib/format";
import type { Exam, LiveExamSummary } from "@/lib/types";

export function ExamCards({ exams }: { exams?: Exam[] }) {
  if (!exams?.length) return <EmptyState title="Nothing scheduled" detail="Upcoming examinations will appear here." />;
  return (
    <div className="mini-list">
      {exams.slice(0, 8).map((exam) => (
        <div className="mini-row" key={exam.id}>
          <div className="exam-symbol">E</div>
          <div className="grow">
            <strong>{exam.title}</strong>
            <small>{formatDate(exam.startTime)} · {exam.batch?.name || "Your batch"}</small>
          </div>
          <Link className="button quiet small-button" href={`/exams/${exam.id}`}>Open</Link>
        </div>
      ))}
    </div>
  );
}

export function LiveExamCards({ exams }: { exams: LiveExamSummary[] }) {
  return (
    <div className="mini-list">
      {exams.map((exam) => (
        <div className="mini-row" key={exam.id}>
          <div className="exam-symbol">E</div>
          <div className="grow">
            <strong>{exam.title}</strong>
            <small>
              {exam.batch?.name || "Assigned batch"} · {exam.joinedCount} joined ·{" "}
              {exam.connectedCount} connected · {exam.participatingCount} participating ·{" "}
              {exam.submittedCount} submitted
            </small>
          </div>
          <StatusPill value={exam.status} />
          <Link className="button quiet small-button" href={`/exams/${exam.id}/monitor`}>Monitor</Link>
        </div>
      ))}
    </div>
  );
}