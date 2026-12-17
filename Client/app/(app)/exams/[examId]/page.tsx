"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { examsApi } from "@/lib/api/exams";
import { queryKeys } from "@/lib/query-keys";
import { ExamDetail } from "@/components/components/exams/ExamDetail";
import { useToast } from "@/components/components/ui/Toast";
import { attemptsApi } from "@/lib/api/attempts";

export default function ExamDetailPage() {
  const params = useParams<{ examId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { announce } = useToast();
  const queryClient = useQueryClient();
  const examId = params.examId;

  const { data: exam, isLoading } = useQuery({
    queryKey: queryKeys.exam(examId),
    queryFn: () => examsApi.get(examId),
    enabled: Boolean(examId),
  });

  if (isLoading || !exam || !user) return <p className="muted">Loading exam…</p>;

  return (
    <ExamDetail
      exam={exam}
      role={user.role}
      onBack={() => router.push("/exams")}
      onChanged={() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.exam(examId) });
        void queryClient.invalidateQueries({ queryKey: ["exams"] });
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      }}
      onStart={async () => {
        try {
          const attempt = await attemptsApi.start(exam.id);
          router.push(`/exam/${attempt.id}`);
        } catch (e) {
          announce("error", e instanceof Error ? e.message : "Could not start attempt.");
        }
      }}
      onMonitor={() => router.push(`/exams/${examId}/monitor`)}
      onMeritList={() => router.push(`/merit-list/${examId}`)}
    />
  );
}