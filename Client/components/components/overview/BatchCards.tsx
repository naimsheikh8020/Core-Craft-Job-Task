// BatchCards.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import type { Batch } from "@/lib/types";

export function BatchCards({ batches }: { batches?: Batch[] }) {
  if (!batches?.length) return <EmptyState title="No assigned batches" detail="Batch assignments will show here." />;
  return (
    <div className="mini-list">
      {batches.map((batch) => (
        <div className="mini-row" key={batch.id}>
          <div className="batch-symbol">B</div>
          <div className="grow">
            <strong>{batch.name}</strong>
            <small>{batch.code} · {batch._count?.students ?? 0} students</small>
          </div>
          <StatusPill value={batch.status} />
        </div>
      ))}
    </div>
  );
}