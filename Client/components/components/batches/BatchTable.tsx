// BatchTable.tsx
import { StatusPill } from "@/components/components/ui/StatusPill";
import type { Batch } from "@/lib/types";

export function BatchTable({ batches, onSelect }: { batches: Batch[]; onSelect: (b: Batch) => void }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Batch</th><th>Status</th><th>Students</th><th>Instructors</th><th>Exams</th><th /></tr>
        </thead>
        <tbody>
          {batches.map((batch) => (
            <tr key={batch.id}>
              <td><strong>{batch.name}</strong><small>{batch.code}</small></td>
              <td><StatusPill value={batch.status} /></td>
              <td>{batch._count?.students ?? batch.students?.length ?? 0}</td>
              <td>{batch._count?.instructors ?? batch.instructors?.length ?? 0}</td>
              <td>{batch._count?.exams ?? 0}</td>
              <td><button className="button quiet small-button" onClick={() => onSelect(batch)} type="button">Details</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}