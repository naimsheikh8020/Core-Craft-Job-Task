// PresenceTable.tsx
import { EmptyState } from "@/components/components/ui/EmptyState";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { formatDate } from "@/lib/format";
import type { JsonRecord } from "@/lib/types";

export function PresenceTable({ presence }: { presence: JsonRecord[] }) {
  if (!presence.length) return <EmptyState title="No active attempts" detail="Student presence appears when attempts begin." />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Student</th><th>Connection</th><th>Attempt</th><th>Last heartbeat</th></tr></thead>
        <tbody>
          {presence.map((item) => {
            const student = item.student as JsonRecord;
            return (
              <tr key={String(item.attemptId)}>
                <td><strong>{String(student.name)}</strong><small>{String(student.email)}</small></td>
                <td><StatusPill value={item.connected ? "CONNECTED" : "DISCONNECTED"} /></td>
                <td><StatusPill value={String(item.attemptStatus)} /></td>
                <td>{formatDate(item.lastHeartbeatAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}