// app/(app)/exams/page.tsx
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useExams } from "@/hooks/queries/useExams";
import { useBatches } from "@/hooks/queries/useBatches";
import { Card } from "@/components/components/ui/Card";
import { Pagination } from "@/components/components/ui/Pagination";
import { ExamTable } from "@/components/components/exams/ExamTable";
import { ExamForm } from "@/components/components/exams/ExamForm";
import { useConfirm } from "@/components/components/ui/ConfirmDialog";
import { useToast } from "@/components/components/ui/Toast";
import { examsApi } from "@/lib/api/exams";
import { attemptsApi } from "@/lib/api/attempts";
import { queryKeys } from "@/lib/query-keys";
import { useRouter } from "next/navigation";
import type { Exam } from "@/lib/types";

export default function ExamsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const confirm = useConfirm();
  const { announce } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const { data: exams, pages, isLoading, refetch } = useExams({
    page,
    search: search.trim(),
    status: statusFilter,
  });

  const { data: batches } = useBatches({ page: 1, pageSize: 100 });

  async function changeStatus(exam: Exam, status: "SCHEDULED" | "LIVE" | "CANCELLED") {
    const message =
      status === "SCHEDULED"
        ? "Schedule this exam? Students will see it according to the schedule."
        : status === "LIVE"
          ? "Start this examination now? The server will begin the timer."
          : "Cancel this examination?";
    const ok = await confirm({ title: "Confirm", message });
    if (!ok) return;
    try {
      await examsApi.setStatus(exam.id, status);
      announce("success", status === "LIVE" ? "The examination is now live." : `Examination ${status.toLowerCase()}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["exams"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
      ]);
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Status update failed.");
    }
  }

  async function startAttempt(exam: Exam) {
    try {
      const attempt = await attemptsApi.start(exam.id);
      router.push(`/exam/${attempt.id}`);
    } catch (e) {
      announce("error", e instanceof Error ? e.message : "Could not start attempt.");
    }
  }

  if (!user) return null;
  const isManager = user.role !== "STUDENT";

  return (
    <section className="view-stack">
      <div className="toolbar">
        <div className="search-box">
          <span>⌕</span>
          <input aria-label="Search examinations" onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search examinations" value={search} />
        </div>
        <select aria-label="Filter examinations" onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} value={statusFilter}>
          <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="SCHEDULED">Scheduled</option>
          <option value="LIVE">Live</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
        </select>
        <button className="button quiet" onClick={() => void refetch()} type="button">Refresh list</button>
      </div>

      {isManager && (
        <ExamForm
          batches={batches}
          onCreated={(exam) => {
            void queryClient.invalidateQueries({ queryKey: ["exams"] });
            router.push(`/exams/${exam.id}`);
          }}
        />
      )}

      <Card className="table-card">
        <div className="section-heading"><div><p className="eyebrow">EXAM CALENDAR</p><h3>Examinations</h3></div></div>
        {isLoading ? <p className="muted">Loading examinations…</p> : (
          <>
            <ExamTable
              exams={exams}
              role={user.role}
              onOpen={(exam) => router.push(`/exams/${exam.id}`)}
              onMonitor={(exam) => router.push(`/exams/${exam.id}/monitor`)}
              onStart={startAttempt}
              onStatus={changeStatus}
            />
            <Pagination page={page} pages={pages} onChange={setPage} />
          </>
        )}
      </Card>
    </section>
  );
}