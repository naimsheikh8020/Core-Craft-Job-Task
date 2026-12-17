// ProctorEvents.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function ProctorEvents({ events }: { events: JsonRecord[] }) {
  if (!events.length) return <EmptyState title="No signals recorded" detail="Observable browser and connection events will show here." />;
  return (
    <div className="activity-list">
      {events.slice(0, 20).map((event) => {
        const student = event.student as JsonRecord;
        return (
          <div className="activity-row" key={String(event.id)}>
            <span className="activity-icon warning-icon">!</span>
            <div>
              <strong>{String(student?.name || "Student")} · {String(event.eventType).replaceAll("_", " ").toLowerCase()}</strong>
              <small>{formatDate(event.createdAt)} · Signal only; not a conclusion of misconduct</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}