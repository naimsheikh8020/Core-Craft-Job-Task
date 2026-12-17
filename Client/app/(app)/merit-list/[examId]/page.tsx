// app/(app)/merit-list/[examId]/page.tsx
"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { resultsApi } from "@/lib/api/results";
import { queryKeys } from "@/lib/query-keys";
import { MeritListPanel } from "@/components/components/results/MeritListPanel";

export default function MeritListPage() {
  const params = useParams<{ examId: string }>();
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.meritList(params.examId),
    queryFn: () => resultsApi.meritList(params.examId),
    enabled: Boolean(params.examId),
  });

  if (isLoading || !data) return <p className="muted">Loading merit list…</p>;
  return <MeritListPanel meritList={data} onBack={() => router.push("/results")} />;
}