import assert from "node:assert/strict";
import test from "node:test";
import { evaluateAttemptInTransaction } from "./evaluation.service.js";

function createTransaction() {
  const calls = { result: null, attemptUpdate: null };
  return {
    calls,
    examResult: {
      async upsert(input) {
        calls.result = input;
        return input.create;
      },
    },
    examAttempt: {
      async update(input) {
        calls.attemptUpdate = input;
        return input;
      },
    },
  };
}

test("evaluates MCQ answers with negative marking and rounds percentage", async () => {
  const tx = createTransaction();
  const attempt = {
    id: "attempt-id",
    examId: "exam-id",
    studentId: "student-id",
    exam: {
      totalMarks: 6,
      questions: [
        {
          id: "correct-question",
          questionType: "MCQ",
          marks: 5,
          negativeMarks: 0,
          options: [{ id: "correct-option", isCorrect: true }],
        },
        {
          id: "incorrect-question",
          questionType: "MCQ",
          marks: 2,
          negativeMarks: 1,
          options: [{ id: "wrong-option", isCorrect: false }],
        },
      ],
    },
    answers: [
      { questionId: "correct-question", selectedOptionId: "correct-option" },
      { questionId: "incorrect-question", selectedOptionId: "wrong-option" },
    ],
  };

  const result = await evaluateAttemptInTransaction(tx, attempt);

  assert.equal(result.obtainedMarks, 4);
  assert.equal(result.totalMarks, 6);
  assert.equal(result.percentage, 66.67);
  assert.equal(tx.calls.attemptUpdate.data.status, "EVALUATED");
});

test("defers result calculation while a written answer is ungraded", async () => {
  const tx = createTransaction();
  const attempt = {
    id: "attempt-id",
    examId: "exam-id",
    studentId: "student-id",
    exam: {
      totalMarks: 5,
      questions: [
        { id: "written-question", questionType: "WRITTEN", marks: 5, options: [] },
      ],
    },
    answers: [
      {
        questionId: "written-question",
        writtenAnswer: "Needs instructor review",
        awardedMarks: null,
      },
    ],
  };

  const result = await evaluateAttemptInTransaction(tx, attempt);

  assert.equal(result, null);
  assert.equal(tx.calls.result, null);
  assert.equal(tx.calls.attemptUpdate, null);
});
