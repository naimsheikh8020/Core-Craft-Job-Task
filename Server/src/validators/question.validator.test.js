import assert from "node:assert/strict";
import test from "node:test";
import {
  createQuestionValidator,
  updateQuestionValidator,
} from "./question.validator.js";

test("question validators load and validate complete MCQ data", () => {
  const question = {
    questionText: "What is 2 + 2?",
    questionType: "MCQ",
    marks: 1,
    options: [
      { optionText: "4", isCorrect: true },
      { optionText: "5", isCorrect: false },
      { optionText: "6", isCorrect: false },
      { optionText: "7", isCorrect: false },
    ],
  };

  assert.deepEqual(createQuestionValidator(question), []);
  assert.notDeepEqual(
    createQuestionValidator({ ...question, options: question.options.slice(0, 3) }),
    [],
  );
  assert.notDeepEqual(
    createQuestionValidator({
      ...question,
      options: question.options.map((option) => ({ ...option, isCorrect: true })),
    }),
    [],
  );
  assert.deepEqual(updateQuestionValidator({ marks: 2 }), []);
  assert.deepEqual(
    createQuestionValidator({ ...question, marks: 5, negativeMarks: 2 }),
    [],
  );
  assert.notDeepEqual(createQuestionValidator({ ...question, marks: 1.5 }), []);
  assert.notDeepEqual(createQuestionValidator({ ...question, negativeMarks: 0.5 }), []);
  assert.notDeepEqual(updateQuestionValidator({ marks: 1.5 }), []);
  assert.notDeepEqual(updateQuestionValidator({ negativeMarks: 0.5 }), []);
  assert.equal(updateQuestionValidator({}).length, 1);
});
