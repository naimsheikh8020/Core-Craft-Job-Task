"use client";

import { useState } from "react";
import { Card } from "@/components/components/ui/Card";
import { StatusPill } from "@/components/components/ui/StatusPill";
import { EmptyState } from "@/components/components/ui/EmptyState";
import type { AnswerValue, Attempt } from "@/lib/types";

interface Props {
  attempt: Attempt;
  answers: Record<string, AnswerValue>;
  secondsLeft: number;
  syncStatus: string;
  submitting: boolean;
  onAnswer: (questionId: string, update: AnswerValue) => void;
  onSubmit: () => void;
}

export function ExamTaking({ attempt, answers, secondsLeft, syncStatus, submitting, onAnswer, onSubmit }: Props) {
  const [current, setCurrent] = useState(0);
  const questions = attempt.exam.questions || [];
  const active = questions[current];
  const remainingLabel = `${Math.floor(secondsLeft / 60).toString().padStart(2, "0")}:${(secondsLeft % 60).toString().padStart(2, "0")}`;

  function isAnswered(id: string, type: "MCQ" | "WRITTEN") {
    return type === "MCQ" ? Boolean(answers[id]?.selectedOptionId) : Boolean(answers[id]?.writtenAnswer?.trim());
  }

  return (
    <section className="view-stack exam-taking">
      <div className="exam-topline">
        <div>
          <p className="eyebrow">{attempt.exam.batch?.name} · EXAMINATION</p>
          <h2>{attempt.exam.title}</h2>
          <p className="muted">{questions.length} questions · {String(attempt.exam.totalMarks)} total marks</p>
        </div>
        <div className={secondsLeft < 300 ? "timer urgent" : "timer"}>
          <span>TIME REMAINING</span>
          <strong>{remainingLabel}</strong>
        </div>
      </div>

      {attempt.exam.instructions && (
        <div className="alert info">
          <strong>Instructions</strong>
          <p>{attempt.exam.instructions}</p>
        </div>
      )}

      <div className="exam-workspace">
        <Card className="question-nav-card">
          <strong>Questions</strong>
          <div className="question-nav-grid">
            {questions.map((question, index) => {
              const answered = isAnswered(question.id, question.questionType);
              return (
                <button
                  aria-label={`Question ${index + 1}, ${index === current ? "current, " : ""}${answered ? "answered" : "unanswered"}`}
                  className={`question-nav ${index === current ? "current" : ""} ${answered ? "answered" : "unanswered"}`}
                  key={question.id}
                  disabled={submitting}
                  onClick={() => setCurrent(index)}
                  type="button"
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <div className="question-nav-legend">
            <span><i className="legend-current" />Current</span>
            <span><i className="legend-answered" />Answered</span>
            <span><i className="legend-unanswered" />Unanswered</span>
          </div>
          <div className="sync-state">
            <span className={syncStatus === "Saved" ? "online-dot" : "warning-dot"} />
            {syncStatus}
          </div>
          <button className="button danger wide" disabled={submitting} onClick={onSubmit} type="button">
            {submitting ? "Submitting..." : "Submit exam"}
          </button>
        </Card>

        <Card className="active-question-card">
          {active ? (
            <>
              <div className="question-head">
                <span>QUESTION {current + 1} OF {questions.length}</span>
                <StatusPill value={`${String(active.marks)} MARKS`} />
              </div>
              <h2>{active.questionText}</h2>
              {active.questionType === "MCQ" ? (
                <div className="answer-options">
                  {active.options.map((option, index) => (
                    <label
                      className={`answer-option ${answers[active.id]?.selectedOptionId === option.id ? "selected" : ""}`}
                      key={option.id}
                    >
                      <input
                        checked={answers[active.id]?.selectedOptionId === option.id}
                        disabled={submitting}
                        name={active.id}
                        onChange={() => onAnswer(active.id, { selectedOptionId: option.id, writtenAnswer: null })}
                        type="radio"
                      />
                      <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                      {option.optionText}
                    </label>
                  ))}
                </div>
              ) : (
                <label className="written-answer">
                  Your answer
                  <textarea
                    maxLength={50000}
                    disabled={submitting}
                    onChange={(e) => onAnswer(active.id, { writtenAnswer: e.target.value, selectedOptionId: null })}
                    placeholder="Write your answer here…"
                    rows={12}
                    value={answers[active.id]?.writtenAnswer || ""}
                  />
                </label>
              )}
              <div className="question-pagination">
                <button className="button quiet" disabled={current === 0 || submitting} onClick={() => setCurrent((v) => Math.max(0, v - 1))} type="button">← Previous</button>
                <span>{active.questionType === "WRITTEN" ? "Written response" : "Select one answer"}</span>
                <button className="button secondary" disabled={current >= questions.length - 1 || submitting} onClick={() => setCurrent((v) => Math.min(questions.length - 1, v + 1))} type="button">Next →</button>
              </div>
            </>
          ) : (
            <EmptyState title="No questions available" detail="Contact your instructor." />
          )}
        </Card>
      </div>
    </section>
  );
}