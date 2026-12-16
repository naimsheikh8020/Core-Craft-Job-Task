import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

const optionSchema = z.object({
  optionText: z.string().trim().min(1).max(4000),
  isCorrect: z.boolean(),
});

const questionFields = {
  questionText: z.string().trim().min(1).max(20000),
  questionType: z.enum(["MCQ", "WRITTEN"]),
  marks: z.number().int().positive(),
  negativeMarks: z.number().int().min(0).optional().default(0),
  position: z.number().int().positive().optional(),
  options: z.array(optionSchema).max(20).optional().default([]),
};

const questionSchema = z.object(questionFields).superRefine((question, context) => {
  if (!question.questionType) return;
  const options = question.options || [];
  if (question.questionType === "MCQ") {
    if (options.length !== 4) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "MCQ questions require exactly four options",
      });
    }
    if (options.filter((option) => option.isCorrect).length !== 1) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Exactly one MCQ option must be correct",
      });
    }
    if (question.negativeMarks > question.marks) {
      context.addIssue({
        code: "custom",
        path: ["negativeMarks"],
        message: "Negative marks cannot exceed question marks",
      });
    }
  } else if (options.length > 0 || (question.negativeMarks || 0) > 0) {
    context.addIssue({
      code: "custom",
      path: ["options"],
      message: "Written questions cannot have options or negative marking",
    });
  }
});

export const createQuestionValidator = zodValidator(questionSchema);
export const updateQuestionValidator = zodValidator(
  z.object({
    ...questionFields,
    negativeMarks: z.number().int().min(0),
    options: z.array(optionSchema).max(20),
  }).partial().refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  })
);

export const reorderQuestionsValidator = zodValidator(
  z.object({
    questionIds: z.array(z.string().uuid()).min(1).max(500),
  })
);
