"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export default function HomePage() {
  const { user, booting } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (booting) return;
    router.replace(user ? "/overview" : "/login");
  }, [booting, user, router]);

  return (
    <main className="loading-screen">
      <div className="spinner" />
      <span>Loading…</span>
    </main>
  );
}