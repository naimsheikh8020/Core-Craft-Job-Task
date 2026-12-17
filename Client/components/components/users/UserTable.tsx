// components/users/UserTable.tsx
import { StatusPill } from "@/components/components/ui/StatusPill";
import { EmptyState } from "@/components/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import type { User } from "@/lib/types";

export function UserTable({ users, onToggle }: { users: User[]; onToggle: (u: User) => void }) {
  if (!users.length) return <EmptyState title="No users found" detail="Try changing your search." />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th /></tr></thead>
        <tbody>
          {users.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.name}</strong></td>
              <td>{item.email}</td>
              <td><StatusPill value={item.role} /></td>
              <td><StatusPill value={item.isActive ? "ACTIVE" : "INACTIVE"} /></td>
              <td>{formatDate(item.createdAt)}</td>
              <td>
                <button
                  className={item.isActive ? "button quiet small-button" : "button primary small-button"}
                  onClick={() => onToggle(item)}
                  type="button"
                >
                  {item.isActive ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}