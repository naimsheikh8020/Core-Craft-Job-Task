"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/components/ui/Toast";
import { useExamAttempt } from "@/hooks/useExamAttempt";
import { ExamTaking } from "@/components/components/exams/ExamTaking";
import { attemptsApi } from "@/lib/api/attempts";
import type { Attempt } from "@/lib/types";

export default function TakeExamPage() {
  const router = useRouter();
  const { announce } = useToast();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (error) {
    return (
      <main className="loading-screen">
        <p className="alert error">{error}</p>
        <button className="button primary" onClick={() => router.push("/attempts")} type="button">Back to history</button>
      </main>
    );
  }

  if (!attempt) {
    return (
      <main className="loading-screen">
        <p className="muted">Open your exam from the Examinations page to resume.</p>
        <button className="button primary" onClick={() => router.push("/exams")} type="button">Go to examinations</button>
      </main>
    );
  }

  return <AttemptRunner initialAttempt={attempt} onDone={() => router.push("/attempts")} />;
}

function AttemptRunner({ initialAttempt, onDone }: { initialAttempt: Attempt; onDone: () => void }) {
  const { announce } = useToast();
  const hook = useExamAttempt(initialAttempt, {
    onSubmitted: () => { onDone(); },
    onError: (m) => announce("error", m),
    onSuccess: (m) => announce("success", m),
  });

  return (
    <ExamTaking
      attempt={hook.attempt}
      answers={hook.answers}
      secondsLeft={hook.secondsLeft}
      syncStatus={hook.syncStatus}
      submitting={hook.submitting}
      onAnswer={hook.updateAnswer}
      onSubmit={() => {
        void (async () => {
          const questions = hook.attempt.exam.questions || [];
          const answered = questions.filter((q) => hook.isAnswered(q.id, q.questionType)).length;
          const unanswered = questions.length - answered;
          const ok = window.confirm(
            `Submit your exam? ${answered} answered, ${unanswered} unanswered. You cannot change answers after submitting.`,
          );
          if (ok) await hook.submit();
        })();
      }}
    />
  );
}