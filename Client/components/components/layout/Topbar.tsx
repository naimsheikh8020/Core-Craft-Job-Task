"use client";

import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";

const TITLES: Record<string, string> = {
  "/overview": "Dashboard",
  "/users": "People management",
  "/batches": "Batch management",
  "/exams": "Examinations",
  "/attempts": "Exam history",
  "/results": "Published results",
};

function titleFor(pathname: string) {
  for (const [prefix, title] of Object.entries(TITLES)) {
    if (pathname.startsWith(prefix)) return title;
  }
  if (pathname.startsWith("/exams/")) return "Exam workspace";
  if (pathname.startsWith("/merit-list/")) return "Examination leaderboard";
  return "Academic workspace";
}

export function Topbar() {
  const { user } = useAuth();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  if (!user) return null;

  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">ACADEMIC OPERATIONS</p>
        <h1>{titleFor(pathname)}</h1>
      </div>
      <div className="topbar-actions">
        <button
          className="button quiet"
          onClick={() => queryClient.invalidateQueries()}
          type="button"
        >
          ↻ Refresh
        </button>
        <div className="user-chip">
          <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
          <div><strong>{user.name}</strong><span>{user.role.toLowerCase()}</span></div>
        </div>
      </div>
    </header>
  );
}