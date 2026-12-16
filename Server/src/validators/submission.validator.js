import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

export const answerPayloadSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionId: z.string().uuid().nullable().optional(),
  writtenAnswer: z.string().max(50000).nullable().optional(),
  clientRevision: z.number().int().positive().optional(),
});

export const answerValidator = zodValidator(answerPayloadSchema);

export const gradeAnswerValidator = zodValidator(
  z.object({
    awardedMarks: z.number().min(0),
  })
);