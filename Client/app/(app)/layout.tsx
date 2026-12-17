"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/hooks/useSocket";
import { Sidebar } from "@/components/components/layout/Sidebar";
import { Topbar } from "@/components/components/layout/Topbar";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, booting } = useAuth();
  const router = useRouter();
  useSocket(); // wire global socket events once for authenticated users

  useEffect(() => {
    if (!booting && !user) router.replace("/login");
  }, [booting, user, router]);

  if (booting) {
    return (
      <main className="loading-screen">
        <div className="spinner" />
        <span>Loading your workspace…</span>
      </main>
    );
  }
  if (!user) return null;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-area">
        <Topbar />
        <div className="content-area">{children}</div>
      </main>
    </div>
  );
}