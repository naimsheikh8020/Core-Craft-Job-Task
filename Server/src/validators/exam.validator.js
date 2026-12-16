import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

const examFields = {
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(10000).nullable().optional(),
  instructions: z.string().trim().max(20000).nullable().optional(),
  batchId: z.string().uuid(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  durationSeconds: z.number().int().positive().max(86400),
  totalMarks: z.number().positive(),
  passingMarks: z.number().min(0),
};

const dateRange = (value, context) => {
  if (value.startTime && value.endTime && value.startTime >= value.endTime) {
    context.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after start time",
    });
  }
  if (
    value.passingMarks !== undefined &&
    value.totalMarks !== undefined &&
    value.passingMarks > value.totalMarks
  ) {
    context.addIssue({
      code: "custom",
      path: ["passingMarks"],
      message: "Passing marks cannot exceed total marks",
    });
  }
};

const examUpdateFields = Object.fromEntries(
  Object.entries(examFields).filter(([field]) => field !== "batchId")
);

export const createExamValidator = zodValidator(
  z.object(examFields).superRefine(dateRange)
);

export const updateExamValidator = zodValidator(
  z.object(examUpdateFields).partial().superRefine(dateRange)
);

export const examStatusValidator = zodValidator(
  z.object({
    status: z.enum(["SCHEDULED", "LIVE", "CANCELLED"]),
  })
);