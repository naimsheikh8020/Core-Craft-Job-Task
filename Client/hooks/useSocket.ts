"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSocket } from "@/lib/socket";
import { queryKeys } from "@/lib/query-keys";
import { useAuth } from "./useAuth";
import { useToast } from "@/components/components/ui/Toast";
import type { Attempt, Exam, JsonRecord } from "@/lib/types";

interface SubmissionUpdate { attemptId?: string; status?: string }
interface ExamCompleted { examId: string; title?: string; status: string; endTime: string; endedAt: string }

export function useSocket() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { announce } = useToast();

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();

    const onConnectError = (error: Error) => {
      announce("error", `Live connection unavailable: ${error.message}`);
    };

    const onExamLive = (exam: Exam) => {
      if (user.role !== "STUDENT") return;
      queryClient.setQueryData<JsonRecord>(queryKeys.dashboard, (current) => {
        if (!current) return current;
        const liveExams = Array.isArray(current.liveExams) ? (current.liveExams as JsonRecord[]) : [];
        const existing = liveExams.find((item) => item.id === exam.id);
        return {
          ...current,
          liveExams: [
            {
              ...exam,
              joinedCount: existing?.joinedCount ?? 0,
              connectedCount: existing?.connectedCount ?? 0,
              participatingCount: existing?.participatingCount ?? 0,
              submittedCount: existing?.submittedCount ?? 0,
            },
            ...liveExams.filter((item) => item.id !== exam.id),
          ],
        };
      });
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      announce("info", `${exam.title} is now live.`);
    };

    const onExamCompleted = (update: ExamCompleted) => {
      if (user.role === "STUDENT") return;
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.monitoring(update.examId) });
      if (user.role === "INSTRUCTOR") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      }
      announce("info", `${update.title || "The exam"} has ended.`);
    };

    const onResultsPublished = (payload: { title?: string }) => {
      if (user.role !== "STUDENT") return;
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: queryKeys.attempts }),
        queryClient.invalidateQueries({ queryKey: queryKeys.results }),
      ]).then(() => announce("success", `${payload.title || "Exam"} results are available.`));
    };

    const onSubmissionUpdate = (update: SubmissionUpdate) => {
      if (user.role === "STUDENT") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.attempts });
        void queryClient.invalidateQueries({ queryKey: queryKeys.results });
      } else {
        // For instructors viewing monitoring, invalidate the relevant query
        // (monitoring queries are keyed by examId; invalidate all monitoring)
        void queryClient.invalidateQueries({ queryKey: ["monitoring"] });
        if (user.role === "INSTRUCTOR") {
          void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
        }
      }
    };

    const onPresenceUpdate = (presence: JsonRecord) => {
      // Merge into monitoring cache for all monitoring queries
      queryClient.setQueriesData<JsonRecord>({ queryKey: ["monitoring"] }, (current) => {
        if (!current) return current;
        const list = Array.isArray(current.presence) ? [...(current.presence as JsonRecord[])] : [];
        const id = String(presence.attemptId);
        const index = list.findIndex((entry) => entry.attemptId === id);
        if (index >= 0) list[index] = { ...list[index], ...presence };
        else list.unshift(presence);
        return { ...current, presence: list };
      });
      if (user.role === "INSTRUCTOR") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      }
    };

    const onProctorAlert = (event: JsonRecord) => {
      queryClient.setQueriesData<JsonRecord>({ queryKey: ["monitoring"] }, (current) => {
        if (!current) return current;
        const events = Array.isArray(current.events) ? (current.events as JsonRecord[]) : [];
        return { ...current, events: [event, ...events].slice(0, 100) };
      });
      if (user.role !== "STUDENT") {
        announce("info", `Proctoring signal recorded: ${String(event.eventType || "activity")}`);
      }
    };

    socket.on("connect_error", onConnectError);
    socket.on("cc:exam_live", onExamLive);
    socket.on("cc:exam_completed", onExamCompleted);
    socket.on("cc:results_published", onResultsPublished);
    socket.on("cc:submission_update", onSubmissionUpdate);
    socket.on("cc:presence_update", onPresenceUpdate);
    socket.on("cc:proctor_alert", onProctorAlert);

    return () => {
      socket.off("connect_error", onConnectError);
      socket.off("cc:exam_live", onExamLive);
      socket.off("cc:exam_completed", onExamCompleted);
      socket.off("cc:results_published", onResultsPublished);
      socket.off("cc:submission_update", onSubmissionUpdate);
      socket.off("cc:presence_update", onPresenceUpdate);
      socket.off("cc:proctor_alert", onProctorAlert);
    };
  }, [user, queryClient, announce]);
}