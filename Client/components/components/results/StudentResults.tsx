// components/results/StudentResults.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function StudentResults({
  results, onMeritList,
}: {
  results: JsonRecord[];
  onMeritList: (examId: string) => void;
}) {
  if (!results.length) {
    return <EmptyState title="No published results yet" detail="Your results appear here after your instructor publishes them." />;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Examination</th><th>Batch</th><th>Score</th><th>Percentage</th><th>Outcome</th><th>Published</th><th /></tr></thead>
        <tbody>
          {results.map((item) => {
            const exam = item.exam as JsonRecord;
            const passed = Number(item.obtainedMarks) >= Number(exam.passingMarks);
            return (
              <tr key={String(item.id)}>
                <td><strong>{String(exam.title)}</strong></td>
                <td>{String((exam.batch as JsonRecord | undefined)?.name || "—")}</td>
                <td>{String(item.obtainedMarks)} / {String(item.totalMarks)}</td>
                <td><strong>{Number(item.percentage).toFixed(1)}%</strong></td>
                <td><StatusPill value={passed ? "PASSED" : "NOT PASSED"} /></td>
                <td>{formatDate(exam.publishedAt)}</td>
                <td>
                  <button className="button quiet small-button" onClick={() => onMeritList(String(exam.id))} type="button">
                    Leaderboard
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}