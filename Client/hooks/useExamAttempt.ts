"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { attemptsApi } from "@/lib/api/attempts";
import { getSocket } from "@/lib/socket";
import type { AnswerValue, Attempt, JsonRecord } from "@/lib/types";

interface PendingAnswer extends AnswerValue {
  questionId: string;
  clientRevision: number;
}

export interface UseExamAttemptResult {
  attempt: Attempt;
  answers: Record<string, AnswerValue>;
  syncStatus: string;
  submitting: boolean;
  secondsLeft: number;
  updateAnswer: (questionId: string, update: AnswerValue) => void;
  submit: () => Promise<void>;
  isAnswered: (questionId: string, questionType: "MCQ" | "WRITTEN") => boolean;
}

export function useExamAttempt(
  initialAttempt: Attempt,
  options: { onSubmitted: (status: string) => void; onError: (message: string) => void; onSuccess: (message: string) => void },
): UseExamAttemptResult {
  const [attempt, setAttempt] = useState(initialAttempt);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [syncStatus, setSyncStatus] = useState("Saved");
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const pendingRef = useRef<Record<string, PendingAnswer>>({});
  const revisionRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  const { onSubmitted, onError, onSuccess } = options;

  // ---------- Hydrate answers ----------
  const hydrate = useCallback((state: Attempt) => {
    const isNew = initializedRef.current !== state.id;
    if (isNew) {
      initializedRef.current = state.id;
      pendingRef.current = {};
      if (debounceRef.current) { clearTimeout(debounceRef.current); debounceRef.current = null; }
    }
    revisionRef.current = Math.max(revisionRef.current, ...state.answers.map((a) => a.version || 0));
    const saved: Record<string, AnswerValue> = {};
    for (const a of state.answers) {
      saved[a.questionId] = { selectedOptionId: a.selectedOptionId, writtenAnswer: a.writtenAnswer };
    }
    if (isNew) { setAnswers(saved); return; }
    setAnswers((current) => {
      const restored = { ...saved, ...current };
      for (const p of Object.values(pendingRef.current)) {
        restored[p.questionId] = {
          ...restored[p.questionId],
          ...(p.selectedOptionId !== undefined && { selectedOptionId: p.selectedOptionId }),
          ...(p.writtenAnswer !== undefined && { writtenAnswer: p.writtenAnswer }),
        };
      }
      return restored;
    });
  }, []);

  useEffect(() => { hydrate(initialAttempt); }, [initialAttempt, hydrate]);

  // ---------- Timer ----------
  useEffect(() => {
    if (attempt.status !== "IN_PROGRESS") return;
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.ceil((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [attempt.id, attempt.status, attempt.expiresAt]);

  // ---------- Sync ----------
  const syncPending = useCallback(async (attemptId: string) => {
    const pending = Object.values(pendingRef.current);
    if (pending.length === 0) return;
    setSyncStatus("Saving...");
    const socket = getSocket();

    await Promise.all(
      pending.map(async (answer) => {
        const { clientRevision, ...payload } = answer;
        if (socket.connected) {
          await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => {
              socket.off("cc:sync_ack", onAck);
              socket.off("cc:sync_error", onError);
              reject(new Error("Answer synchronization timed out."));
            }, 10000);
            const onAck = (p: { questionId?: string; clientRevision?: number }) => {
              if (p.questionId !== answer.questionId || p.clientRevision !== clientRevision) return;
              clearTimeout(timeout);
              socket.off("cc:sync_ack", onAck);
              socket.off("cc:sync_error", onError);
              if (pendingRef.current[answer.questionId]?.clientRevision === clientRevision) {
                delete pendingRef.current[answer.questionId];
              }
              resolve();
            };
            const onError = (e: { message?: string }) => {
              clearTimeout(timeout);
              socket.off("cc:sync_ack", onAck);
              socket.off("cc:sync_error", onError);
              reject(new Error(e.message || "Answer synchronization failed."));
            };
            socket.on("cc:sync_ack", onAck);
            socket.on("cc:sync_error", onError);
            socket.emit("cc:answer_update", { attemptId, ...payload, clientRevision });
          });
        } else {
          await attemptsApi.saveAnswer(attemptId, { ...payload, clientRevision });
          if (pendingRef.current[answer.questionId]?.clientRevision === clientRevision) {
            delete pendingRef.current[answer.questionId];
          }
        }
      }),
    );
    setSyncStatus(Object.keys(pendingRef.current).length ? "Saving..." : "Saved");
  }, []);

  // ---------- Socket wiring for attempt ----------
  useEffect(() => {
    if (attempt.status !== "IN_PROGRESS") return;
    const socket = getSocket();
    socket.emit("cc:attempt:join", { attemptId: attempt.id });
    const heartbeat = setInterval(() => socket.emit("cc:heartbeat", { attemptId: attempt.id }), 10000);

    const onState = (state: Attempt) => { setAttempt(state); hydrate(state); };
    const onSyncError = (payload: { message?: string }) => {
      setSyncStatus("Retry needed");
      onError(payload.message || "Answer sync failed.");
    };
    const onSubmissionUpdate = (update: { attemptId?: string; status?: string }) => {
      if (update.attemptId !== attemptRef.current.id) return;
      if (!["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(update.status || "")) return;
      setAttempt((c) => (c ? { ...c, status: update.status! } : c));
      setSubmitting(false);
      onSubmitted(update.status!);
    };

    socket.on("cc:attempt_state", onState);
    socket.on("cc:sync_error", onSyncError);
    socket.on("cc:submission_update", onSubmissionUpdate);

    return () => {
      clearInterval(heartbeat);
      socket.off("cc:attempt_state", onState);
      socket.off("cc:sync_error", onSyncError);
      socket.off("cc:submission_update", onSubmissionUpdate);
    };
  }, [attempt.id, attempt.status, hydrate, onSubmitted, onError]);

  // ---------- Proctoring ----------
  useEffect(() => {
    if (attempt.status !== "IN_PROGRESS") return;
    const socket = getSocket();
    const send = (eventType: string) => socket.emit("cc:proctor_event", { attemptId: attempt.id, eventType });
    const onVisibility = () => { if (document.visibilityState === "hidden") send("TAB_SWITCH"); };
    const onBlur = () => send("WINDOW_BLUR");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [attempt.id, attempt.status]);

  // ---------- Answer updates ----------
  const updateAnswer = useCallback((questionId: string, update: AnswerValue) => {
    if (attemptRef.current.status !== "IN_PROGRESS" || submittingRef.current) return;
    const pending: PendingAnswer = { questionId, ...update, clientRevision: ++revisionRef.current };
    pendingRef.current[questionId] = pending;
    setAnswers((c) => ({ ...c, [questionId]: { ...c[questionId], ...update } }));
    setSyncStatus("Saving...");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { void syncPending(attemptRef.current.id); }, 350);
  }, [syncPending]);

  // ---------- Submit ----------
  const submit = useCallback(async () => {
    if (attemptRef.current.status !== "IN_PROGRESS" || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    if (debounceRef.current) { clearTimeout(debounceRef.current); debounceRef.current = null; }
    try {
      await syncPending(attemptRef.current.id);
    } catch (e) {
      submittingRef.current = false;
      setSubmitting(false);
      setSyncStatus("Retry needed");
      onError(e instanceof Error ? e.message : "Save pending answers before submitting.");
      return;
    }
    const socket = getSocket();
    if (socket.connected) {
      setSyncStatus("Submitting...");
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          socket.off("cc:submission_ack", onAck);
          socket.off("cc:sync_error", onErrorHandler);
          reject(new Error("Submission timed out."));
        }, 15000);
        const onAck = (result: JsonRecord) => {
          clearTimeout(timeout);
          socket.off("cc:submission_ack", onAck);
          socket.off("cc:sync_error", onErrorHandler);
          submittingRef.current = false;
          setSubmitting(false);
          const status = String((result.attempt as JsonRecord | undefined)?.status || "SUBMITTED");
          setAttempt((c) => (c ? { ...c, status } : c));
          onSuccess("Your exam has been submitted.");
          onSubmitted(status);
          resolve();
        };
        const onErrorHandler = (e: { message?: string }) => {
          clearTimeout(timeout);
          socket.off("cc:submission_ack", onAck);
          socket.off("cc:sync_error", onErrorHandler);
          submittingRef.current = false;
          setSubmitting(false);
          setSyncStatus("Retry needed");
          reject(new Error(e.message || "Submission could not be completed."));
        };
        socket.once("cc:submission_ack", onAck);
        socket.once("cc:sync_error", onErrorHandler);
        socket.emit("cc:submit_exam", { attemptId: attemptRef.current.id });
      }).catch((e) => {
        onError(e instanceof Error ? e.message : "Submission failed.");
      });
      return;
    }

    try {
      const result = await attemptsApi.submit(attemptRef.current.id);
      submittingRef.current = false;
      setSubmitting(false);
      const submittedAttempt = result.attempt as JsonRecord | undefined;
      const status = typeof submittedAttempt?.status === "string" ? submittedAttempt.status : "SUBMITTED";
      setAttempt((c) => (c ? { ...c, status } : c));
      onSuccess("Your exam has been submitted.");
      onSubmitted(status);
    } catch (e) {
      submittingRef.current = false;
      setSubmitting(false);
      onError(e instanceof Error ? e.message : "Submission failed.");
    }
  }, [syncPending, onError, onSuccess, onSubmitted]);

  const isAnswered = useCallback(
    (questionId: string, questionType: "MCQ" | "WRITTEN") => {
      const a = answers[questionId];
      return questionType === "MCQ" ? Boolean(a?.selectedOptionId) : Boolean(a?.writtenAnswer?.trim());
    },
    [answers],
  );

  return { attempt, answers, syncStatus, submitting, secondsLeft, updateAnswer, submit, isAnswered };
}