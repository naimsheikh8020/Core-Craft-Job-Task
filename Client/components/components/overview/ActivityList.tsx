// ActivityList.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function ActivityList({ items }: { items?: JsonRecord[] }) {
  if (!items?.length) return <EmptyState title="No activity yet" detail="New platform activity will appear here." />;
  return (
    <div className="activity-list">
      {items.map((item) => (
        <div className="activity-row" key={String(item.id)}>
          <span className="activity-icon">↗</span>
          <div>
            <strong>{String(item.description || item.type)}</strong>
            <small>{formatDate(item.createdAt)}</small>
          </div>
        </div>
      ))}
    </div>
  );
}