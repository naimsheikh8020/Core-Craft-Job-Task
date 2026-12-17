// app/(app)/exams/[examId]/monitor/page.tsx
"use client";

import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useMonitoring } from "@/hooks/queries/useMonitoring";
import { MonitoringPanel } from "@/components/components/monitoring/MonitoringPanel";

export default function MonitorPage() {
  const params = useParams<{ examId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const examId = params.examId;
  const { data, isLoading, refetch } = useMonitoring(examId);

  if (isLoading || !data) return <p className="muted">Loading monitoring…</p>;

  return (
    <MonitoringPanel
      examId={examId}
      data={data}
      onRefresh={() => void refetch()}
      onBack={() => router.push("/exams")}
      onChanged={() => void queryClient.invalidateQueries({ queryKey: ["monitoring"] })}
    />
  );
}