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

export async function publishResults(examId, user) {
  await assertExamAccess(examId, user, { manage: true });

  return prisma.$transaction(async (tx) => {
    const exam = await tx.exam.findUnique({
      where: { id: examId },
      include: {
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
      select: { id: true, status: true, publishedAt: true, meritList: true },
    });
  });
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