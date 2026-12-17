// ResultList.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function ResultList({ items }: { items?: JsonRecord[] }) {
  if (!items?.length) return <EmptyState title="No published scores" detail="Published results will appear here." />;
  return (
    <div className="mini-list">
      {items.map((item) => {
        const exam = item.exam as JsonRecord;
        return (
          <div className="mini-row" key={String(item.id)}>
            <div className="result-symbol">%</div>
            <div className="grow">
              <strong>{String(exam.title)}</strong>
              <small>{formatDate(exam.publishedAt)}</small>
            </div>
            <strong>{Number(item.percentage).toFixed(1)}%</strong>
          </div>
        );
      })}
    </div>
  );
}