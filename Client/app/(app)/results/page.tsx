// app/(app)/results/page.tsx
"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useResults } from "@/hooks/queries/useResults";
import { Card } from "@/components/components/ui/Card";
import { StudentResults } from "@/components/components/results/StudentResults";

export default function ResultsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { data: results = [], isLoading } = useResults(user?.role === "STUDENT");

  if (isLoading) return <p className="muted">Loading results…</p>;

  return (
    <Card className="table-card">
      <div className="section-heading"><div><p className="eyebrow">ACADEMIC PERFORMANCE</p><h3>Published results</h3></div></div>
      <StudentResults results={results} onMeritList={(examId) => router.push(`/merit-list/${examId}`)} />
    </Card>
  );
}