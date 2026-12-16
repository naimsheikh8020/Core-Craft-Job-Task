import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { assertExamAccess } from "../../utils/authorization.js";
import { evaluateAttemptInTransaction } from "./evaluation.service.js";

export async function evaluateWrittenAnswer(answerId, instructor, awardedMarks) {
  const answer = await prisma.examAnswer.findUnique({
    where: { id: answerId },
    include: {
      question: { select: { questionType: true, marks: true } },
      attempt: {
        select: {
          id: true,
          examId: true,
          status: true,
        },
      },
    },
  });

  if (!answer) {
    throw new ApiError(404, "Answer not found", "ANSWER_NOT_FOUND");
  }
  await assertExamAccess(answer.attempt.examId, instructor, { manage: true });

  if (answer.question.questionType !== "WRITTEN") {
    throw new ApiError(400, "Only written answers can be manually evaluated", "NOT_A_WRITTEN_ANSWER");
  }
  if (!["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(answer.attempt.status)) {
    throw new ApiError(409, "The attempt must be submitted before evaluation", "ATTEMPT_NOT_SUBMITTED");
  }
  if (awardedMarks > Number(answer.question.marks)) {
    throw new ApiError(400, "Awarded marks cannot exceed question marks", "MARKS_EXCEED_QUESTION");
  }

  return prisma.$transaction(async (tx) => {
    const updatedAnswer = await tx.examAnswer.update({
      where: { id: answerId },
      data: { awardedMarks },
    });
    const attempt = await tx.examAttempt.findUnique({
      where: { id: answer.attempt.id },
      include: {
        exam: {
          include: {
            questions: { include: { options: true } },
          },
        },
        answers: true,
      },
    });
    const result = await evaluateAttemptInTransaction(tx, attempt);
    return { answer: updatedAnswer, result };
  });
}

export function isAutoPublishableMcqExam(exam, now = new Date()) {
  return Boolean(
    exam &&
      exam.status === "COMPLETED" &&
      !exam.publishedAt &&
      exam.endTime <= now &&
      exam.questions.length > 0 &&
      exam.questions.every((question) => question.questionType === "MCQ") &&
      exam.attempts.length > 0 &&
      exam.attempts.every((attempt) => attempt.status === "EVALUATED")
  );
}

async function publishExamResults(examId, { automatic = false } = {}) {
  return prisma.$transaction(async (tx) => {
    const exam = await tx.exam.findUnique({
      where: { id: examId },
      include: {
        ...(automatic && { questions: { select: { questionType: true } } }),
        attempts: { select: { id: true, status: true } },
        results: {
          orderBy: [
            { obtainedMarks: "desc" },
            { evaluatedAt: "asc" },
            { studentId: "asc" },
          ],
          select: {
            id: true,
            studentId: true,
            obtainedMarks: true,
            evaluatedAt: true,
          },
        },
      },
    });

    if (automatic && !isAutoPublishableMcqExam(exam)) return null;
    if (
      !exam ||
      exam.status === "CANCELLED" ||
      (exam.status !== "COMPLETED" && exam.endTime > new Date())
    ) {
      throw new ApiError(409, "Results can only be published after the examination is complete", "EXAM_NOT_COMPLETE");
    }

    if (exam.attempts.some((attempt) => attempt.status !== "EVALUATED")) {
      throw new ApiError(409, "All submitted attempts must be evaluated before results are published", "EVALUATION_INCOMPLETE");
    }

    const publishedAt = new Date();
    const claim = await tx.exam.updateMany({
      where: { id: examId, publishedAt: null },
      data: { publishedAt },
    });
    if (claim.count !== 1) {
      if (automatic) return null;
      return tx.exam.findUnique({
        where: { id: examId },
        select: { id: true, status: true, publishedAt: true, meritList: true },
      });
    }

    const meritList = await tx.meritList.upsert({
      where: { examId },
      create: { examId, status: "PUBLISHED", publishedAt },
      update: { status: "PUBLISHED", publishedAt, errorMessage: null },
    });

    await tx.meritListEntry.deleteMany({ where: { meritListId: meritList.id } });
    const entries = exam.results.map((result, index) => ({
      meritListId: meritList.id,
      studentId: result.studentId,
      rank: index + 1,
      score: result.obtainedMarks,
    }));

    if (entries.length) {
      await tx.meritListEntry.createMany({ data: entries });
    }

    for (let index = 0; index < exam.results.length; index += 1) {
      await tx.examResult.update({
        where: { id: exam.results[index].id },
        data: { rank: index + 1 },
      });
    }

    return tx.exam.update({
      where: { id: examId },
      data: { publishedAt, status: "COMPLETED", endedAt: exam.endedAt || publishedAt },
      select: {
        id: true,
        title: true,
        batchId: true,
        status: true,
        publishedAt: true,
        meritList: true,
      },
    });
  });
}

export async function publishResults(examId, user) {
  await assertExamAccess(examId, user, { manage: true });
  return publishExamResults(examId);
}

export async function autoPublishMcqResults() {
  const exams = await prisma.exam.findMany({
    where: {
      status: "COMPLETED",
      publishedAt: null,
      endTime: { lte: new Date() },
      questions: { some: {}, every: { questionType: "MCQ" } },
      attempts: { some: {}, every: { status: "EVALUATED" } },
    },
    select: { id: true },
  });
  const published = [];
  for (const exam of exams) {
    const result = await publishExamResults(exam.id, { automatic: true });
    if (result) published.push(result);
  }
  return published;
}

export async function listExamResults(examId, user) {
  const exam = await assertExamAccess(examId, user);
  if (user.role === "STUDENT" && !exam.publishedAt) {
    throw new ApiError(404, "Published results not found", "RESULTS_NOT_FOUND");
  }

  const where = { examId };
  if (user.role === "STUDENT") where.studentId = user.id;

  return prisma.examResult.findMany({
    where,
    orderBy: [{ rank: "asc" }, { studentId: "asc" }],
    include: {
      student: {
        select: {
          id: true,
          name: true,
          ...(user.role === "STUDENT" ? {} : { email: true }),
        },
      },
      exam: { select: { title: true, passingMarks: true, publishedAt: true } },
    },
  });
}

export async function getMyPublishedResults(studentId) {
  const results = await prisma.examResult.findMany({
    where: {
      studentId,
      exam: { publishedAt: { not: null } },
    },
    orderBy: { evaluatedAt: "desc" },
    include: {
      exam: {
        select: {
          id: true,
          title: true,
          totalMarks: true,
          passingMarks: true,
          publishedAt: true,
          batch: { select: { name: true } },
        },
      },
    },
  });

  return results.map((result) => ({
    ...result,
    passed: Number(result.obtainedMarks) >= Number(result.exam.passingMarks),
  }));
}

export async function getMeritList(examId, user) {
  const exam = await assertExamAccess(examId, user);
  if (user.role === "STUDENT" && !exam.publishedAt) {
    throw new ApiError(404, "Published merit list not found", "MERIT_LIST_NOT_FOUND");
  }

  const meritList = await prisma.meritList.findUnique({
    where: { examId },
    include: {
      entries: {
        orderBy: { rank: "asc" },
        include: {
          student: {
            select: { id: true, name: true },
          },
        },
      },
      exam: { select: { id: true, title: true, publishedAt: true } },
    },
  });
  if (!meritList || meritList.status !== "PUBLISHED") {
    throw new ApiError(404, "Published merit list not found", "MERIT_LIST_NOT_FOUND");
  }
  return meritList;
}