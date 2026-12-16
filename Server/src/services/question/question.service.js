import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { assertExamAccess } from "../../utils/authorization.js";

async function ensureEditableExam(examId, user) {
  if (!["ADMIN", "INSTRUCTOR"].includes(user.role)) {
    throw new ApiError(403, "You do not have permission to manage this examination", "FORBIDDEN");
  }
  const where = { id: examId };
  if (user.role === "INSTRUCTOR") {
    where.batch = { instructors: { some: { instructorId: user.id } } };
  }
  const exam = await prisma.exam.findFirst({
    where,
    select: {
      id: true,
      status: true,
      _count: { select: { attempts: true } },
    },
  });
  if (!exam) {
    throw new ApiError(404, "Examination not found", "EXAM_NOT_FOUND");
  }
  if (exam.status !== "DRAFT" || exam._count.attempts > 0) {
    throw new ApiError(409, "Questions can only be changed on a draft without attempts", "QUESTIONS_LOCKED");
  }
}

function optionData(options) {
  return options.map((option, position) => ({
    optionText: option.optionText.trim(),
    position: position + 1,
    isCorrect: option.isCorrect,
  }));
}

export async function listExamQuestions(examId, user) {
  const exam = await assertExamAccess(examId, user);
  if (
    user.role === "STUDENT" &&
    !["SCHEDULED", "LIVE", "COMPLETED"].includes(exam.status)
  ) {
    throw new ApiError(404, "Examination not found", "EXAM_NOT_FOUND");
  }
  const questions = await prisma.question.findMany({
    where: { examId },
    orderBy: { position: "asc" },
    include: {
      options: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          optionText: true,
          position: true,
          ...(user.role === "STUDENT" ? {} : { isCorrect: true }),
        },
      },
    },
  });
  return questions;
}

export async function createQuestion(examId, user, input) {
  await ensureEditableExam(examId, user);
  const currentMax = await prisma.question.aggregate({
    where: { examId },
    _max: { position: true },
  });
  const position = input.position || (currentMax._max.position || 0) + 1;
  const { options = [], ...data } = input;

  return prisma.question.create({
    data: {
      ...data,
      examId,
      position,
      options: options.length
        ? { create: optionData(options) }
        : undefined,
    },
    include: { options: { orderBy: { position: "asc" } } },
  });
}

export async function updateQuestion(questionId, user, input) {
  const current = await prisma.question.findUnique({
    where: { id: questionId },
    include: { exam: { select: { id: true } }, options: true },
  });
  if (!current) {
    throw new ApiError(404, "Question not found", "QUESTION_NOT_FOUND");
  }
  await ensureEditableExam(current.examId, user);

  const { options, ...data } = input;
  const nextType = data.questionType || current.questionType;
  const nextOptions = options === undefined
    ? nextType === "WRITTEN"
      ? []
      : current.options
    : options;
  const nextNegativeMarks = data.negativeMarks ?? Number(current.negativeMarks);

  if (
    (nextType === "MCQ" &&
      (nextOptions.length !== 4 ||
        nextOptions.filter((option) => option.isCorrect).length !== 1)) ||
    (nextType === "WRITTEN" &&
      (nextOptions.length > 0 || nextNegativeMarks > 0))
  ) {
    throw new ApiError(400, "Question type, options, and marking rules are inconsistent", "INVALID_QUESTION_CONFIGURATION");
  }

  const shouldReplaceOptions =
    options !== undefined || (nextType === "WRITTEN" && current.options.length > 0);

  return prisma.$transaction(async (tx) => {
    if (shouldReplaceOptions) {
      await tx.questionOption.deleteMany({ where: { questionId } });
    }
    return tx.question.update({
      where: { id: questionId },
      data: {
        ...data,
        ...(shouldReplaceOptions && {
          options: options?.length ? { create: optionData(options) } : undefined,
        }),
      },
      include: { options: { orderBy: { position: "asc" } } },
    });
  });
}

export async function deleteQuestion(questionId, user) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    select: { id: true, examId: true },
  });
  if (!question) {
    throw new ApiError(404, "Question not found", "QUESTION_NOT_FOUND");
  }
  await ensureEditableExam(question.examId, user);
  await prisma.question.delete({ where: { id: questionId } });
}

export async function reorderExamQuestions(examId, user, questionIds) {
  await ensureEditableExam(examId, user);
  const existing = await prisma.question.findMany({
    where: { examId },
    select: { id: true },
  });
  const requested = new Set(questionIds);
  if (
    requested.size !== questionIds.length ||
    existing.length !== questionIds.length ||
    existing.some((question) => !requested.has(question.id))
  ) {
    throw new ApiError(400, "Question order must include each exam question exactly once", "INVALID_QUESTION_ORDER");
  }

  await prisma.$transaction(async (tx) => {
    for (let index = 0; index < questionIds.length; index += 1) {
      await tx.question.update({
        where: { id: questionIds[index] },
        data: { position: -(index + 1) },
      });
    }
    for (let index = 0; index < questionIds.length; index += 1) {
      await tx.question.update({
        where: { id: questionIds[index] },
        data: { position: index + 1 },
      });
    }
  });

  return listExamQuestions(examId, user);
}