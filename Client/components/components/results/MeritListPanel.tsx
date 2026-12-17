// components/results/MeritListPanel.tsx
import { Card } from "@/components/components/ui/Card";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function MeritListPanel({ meritList, onBack }: { meritList: JsonRecord; onBack: () => void }) {
  const exam = meritList.exam as JsonRecord;
  const entries = Array.isArray(meritList.entries) ? (meritList.entries as JsonRecord[]) : [];
  return (
    <Card className="table-card">
      <div className="detail-toolbar">
        <div><p className="eyebrow">OFFICIAL MERIT LIST</p><h2>{String(exam.title || "Examination")}</h2></div>
        <button className="button quiet" onClick={onBack} type="button">← Back to results</button>
      </div>
      <p className="muted">Published {formatDate(exam.publishedAt)} · Rankings are based on final evaluated marks.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Rank</th><th>Student</th><th>Score</th></tr></thead>
          <tbody>
            {entries.map((entry) => {
              const student = entry.student as JsonRecord;
              return (
                <tr key={String(entry.id)}>
                  <td><strong>#{String(entry.rank)}</strong></td>
                  <td>{String(student.name)}</td>
                  <td><strong>{String(entry.score)}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {entries.length === 0 && <EmptyState title="No merit list entries" detail="No results were available when this list was published." />}
      </div>
    </Card>
  );
}