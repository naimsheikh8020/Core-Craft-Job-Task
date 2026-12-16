import { randomUUID } from "node:crypto";
import prisma from "../../config/database.js";
import redis, { isRedisAvailable } from "../../config/redis.js";
import ApiError from "../../utils/ApiError.js";
import { evaluateAttemptInTransaction } from "../result/evaluation.service.js";
import { answerPayloadSchema } from "../../validators/submission.validator.js";
import { assertExamAccess } from "../../utils/authorization.js";
import { getPagination } from "../../utils/pagination.js";

const pendingSetKey = "cc:exam:pending-attempts";
const releaseLockScript = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;
const deletePendingScript = `
  if redis.call("HGET", KEYS[1], ARGV[1]) == ARGV[2] then
    redis.call("HDEL", KEYS[1], ARGV[1])
  end
  if redis.call("HLEN", KEYS[1]) == 0 then
    redis.call("DEL", KEYS[1])
    redis.call("SREM", KEYS[2], ARGV[3])
  end
  return 1
`;

const pendingKey = (attemptId) => `cc:exam:pending:${attemptId}`;
const flushLockKey = (attemptId) => `cc:exam:flush-lock:${attemptId}`;
const submitLockKey = (attemptId) => `cc:exam:submit-lock:${attemptId}`;

async function getAttemptRecord(attemptId, studentId) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, studentId },
    include: {
      exam: {
        include: {
          batch: { select: { id: true, name: true, code: true } },
          questions: {
            orderBy: { position: "asc" },
            include: { options: { orderBy: { position: "asc" } } },
          },
        },
      },
      answers: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!attempt) {
    throw new ApiError(404, "Examination attempt not found", "ATTEMPT_NOT_FOUND");
  }
  return attempt;
}

function publicAttempt(attempt) {
  const now = Date.now();
  return {
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
    remainingSeconds: attempt.status === "IN_PROGRESS"
      ? Math.max(0, Math.ceil((attempt.expiresAt.getTime() - now) / 1000))
      : 0,
    exam: {
      id: attempt.exam.id,
      title: attempt.exam.title,
      description: attempt.exam.description,
      instructions: attempt.exam.instructions,
      durationSeconds: attempt.exam.durationSeconds,
      totalMarks: attempt.exam.totalMarks,
      passingMarks: attempt.exam.passingMarks,
      startTime: attempt.exam.startTime,
      endTime: attempt.exam.endTime,
      batch: attempt.exam.batch,
      questions: attempt.exam.questions.map((question) => ({
        id: question.id,
        questionText: question.questionText,
        questionType: question.questionType,
        marks: question.marks,
        position: question.position,
        options: question.options.map(({ id, optionText, position }) => ({
          id,
          optionText,
          position,
        })),
      })),
    },
    answers: attempt.answers.map((answer) => ({
      id: answer.id,
      questionId: answer.questionId,
      selectedOptionId: answer.selectedOptionId,
      writtenAnswer: answer.writtenAnswer,
      version: answer.version,
      updatedAt: answer.updatedAt,
    })),
  };
}

export async function getStudentAttempt(attemptId, studentId) {
  return publicAttempt(await getAttemptRecord(attemptId, studentId));
}

export async function getMyAttempts(studentId) {
  const attempts = await prisma.examAttempt.findMany({
    where: { studentId },
    orderBy: { startedAt: "desc" },
    take: 100,
    include: {
      exam: {
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
          totalMarks: true,
          publishedAt: true,
          batch: { select: { name: true } },
        },
      },
      result: {
        select: { obtainedMarks: true, totalMarks: true, percentage: true },
      },
    },
  });

  return attempts.map((attempt) => ({
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    exam: attempt.exam,
    result: attempt.exam.publishedAt ? attempt.result : null,
  }));
}

export async function listExamAttempts(examId, user, query) {
  await assertExamAccess(examId, user, { manage: true });
  const { page, pageSize, skip, take } = getPagination(query);
  const [attempts, total] = await Promise.all([
    prisma.examAttempt.findMany({
      where: { examId },
      skip,
      take,
      orderBy: { startedAt: "desc" },
      include: {
        student: { select: { id: true, name: true, email: true } },
        answers: {
          include: {
            question: {
              include: { options: { orderBy: { position: "asc" } } },
            },
          },
        },
        result: true,
      },
    }),
    prisma.examAttempt.count({ where: { examId } }),
  ]);
  return {
    attempts,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function startExamAttempt(examId, student, clientIp) {
  const now = new Date();
  const exam = await prisma.exam.findFirst({
    where: {
      id: examId,
      status: { in: ["SCHEDULED", "LIVE"] },
      batch: {
        students: {
          some: { studentId: student.id, status: "ACTIVE" },
        },
      },
    },
    include: { _count: { select: { questions: true } } },
  });

  if (!exam || exam._count.questions === 0) {
    throw new ApiError(404, "Examination is not available", "EXAM_NOT_AVAILABLE");
  }
  if (now < exam.startTime || now >= exam.endTime) {
    throw new ApiError(409, "Examination is outside its scheduled window", "EXAM_NOT_OPEN");
  }

  let attempt = await prisma.examAttempt.findUnique({
    where: { examId_studentId: { examId, studentId: student.id } },
    select: { id: true, status: true, expiresAt: true },
  });
  if (attempt) {
    if (attempt.status === "IN_PROGRESS" && attempt.expiresAt <= now) {
      await finalizeAttempt(attempt.id, { auto: true });
    }
    return getStudentAttempt(attempt.id, student.id);
  }

  const durationExpiry = new Date(now.getTime() + exam.durationSeconds * 1000);
  const expiresAt = durationExpiry < exam.endTime ? durationExpiry : exam.endTime;

  try {
    attempt = await prisma.examAttempt.create({
      data: {
        examId,
        studentId: student.id,
        startedAt: now,
        expiresAt,
        lastHeartbeatAt: now,
        clientIp: clientIp || null,
      },
      select: { id: true },
    });
  } catch (error) {
    if (error.code !== "P2002") throw error;
    attempt = await prisma.examAttempt.findUnique({
      where: { examId_studentId: { examId, studentId: student.id } },
      select: { id: true },
    });
    if (!attempt) throw error;
  }

  return getStudentAttempt(attempt.id, student.id);
}

async function validateAndPersistAnswer(tx, attemptId, input, receivedAt = new Date()) {
  const attempt = await tx.examAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, examId: true, status: true, expiresAt: true },
  });
  if (!attempt || attempt.status !== "IN_PROGRESS") {
    throw new ApiError(409, "This examination attempt is no longer active", "ATTEMPT_CLOSED");
  }
  if (receivedAt >= attempt.expiresAt) {
    throw new ApiError(409, "Answer was received after the examination deadline", "ATTEMPT_EXPIRED");
  }

  const question = await tx.question.findFirst({
    where: { id: input.questionId, examId: attempt.examId },
    include: { options: { select: { id: true } } },
  });
  if (!question) {
    throw new ApiError(400, "Question does not belong to this examination", "INVALID_QUESTION");
  }

  const selectedOptionId = input.selectedOptionId ?? null;
  const writtenAnswer = input.writtenAnswer ?? null;

  if (question.questionType === "MCQ") {
    if (writtenAnswer?.trim()) {
      throw new ApiError(400, "MCQ answers must select an option", "INVALID_ANSWER_TYPE");
    }
    if (
      selectedOptionId &&
      !question.options.some((option) => option.id === selectedOptionId)
    ) {
      throw new ApiError(400, "Selected option does not belong to the question", "INVALID_OPTION");
    }
  } else if (selectedOptionId) {
    throw new ApiError(400, "Written answers cannot select an option", "INVALID_ANSWER_TYPE");
  }

  const existingAnswer = await tx.examAnswer.findUnique({
    where: {
      attemptId_questionId: { attemptId, questionId: input.questionId },
    },
  });
  const normalizedOptionId = question.questionType === "MCQ" ? selectedOptionId : null;
  const normalizedWrittenAnswer = question.questionType === "WRITTEN" ? writtenAnswer : null;

  if (
    existingAnswer &&
    input.clientRevision !== undefined &&
    input.clientRevision <= existingAnswer.version
  ) {
    return existingAnswer;
  }

  if (
    existingAnswer &&
    existingAnswer.selectedOptionId === normalizedOptionId &&
    existingAnswer.writtenAnswer === normalizedWrittenAnswer
  ) {
    if (
      input.clientRevision !== undefined &&
      input.clientRevision > existingAnswer.version
    ) {
      return tx.examAnswer.update({
        where: { id: existingAnswer.id },
        data: { version: input.clientRevision },
      });
    }
    return existingAnswer;
  }

  return tx.examAnswer.upsert({
    where: {
      attemptId_questionId: { attemptId, questionId: input.questionId },
    },
    create: {
      attemptId,
      questionId: input.questionId,
      selectedOptionId: normalizedOptionId,
      writtenAnswer: normalizedWrittenAnswer,
      version: input.clientRevision ?? 1,
    },
    update: {
      selectedOptionId: normalizedOptionId,
      writtenAnswer: normalizedWrittenAnswer,
      version: input.clientRevision ?? { increment: 1 },
    },
  });
}

async function persistAnswer(attemptId, input) {
  return prisma.$transaction((tx) =>
    validateAndPersistAnswer(tx, attemptId, input)
  );
}

async function clearPendingIfUnchanged(attemptId, questionId, serialized) {
  const key = pendingKey(attemptId);
  await redis.eval(
    deletePendingScript,
    2,
    key,
    pendingSetKey,
    questionId,
    serialized,
    attemptId
  );
}

export async function flushAttemptAnswers(attemptId) {
  if (!isRedisAvailable()) return false;

  const lockToken = randomUUID();
  const lockKey = flushLockKey(attemptId);
  const acquired = await redis.set(lockKey, lockToken, "PX", 15000, "NX");
  if (acquired !== "OK") return false;

  try {
    const key = pendingKey(attemptId);
    const pending = await redis.hgetall(key);
    const updates = Object.entries(pending);
    if (!updates.length) {
      await redis.srem(pendingSetKey, attemptId);
      return true;
    }

    await prisma.$transaction(async (tx) => {
      for (const [questionId, serialized] of updates) {
        let answer;
        let receivedAt;
        try {
          const decoded = JSON.parse(serialized);
          answer = answerPayloadSchema.parse({ ...decoded, questionId });
          receivedAt = decoded.receivedAt
            ? new Date(decoded.receivedAt)
            : new Date();
          if (Number.isNaN(receivedAt.getTime())) {
            throw new Error("Invalid answer receipt timestamp");
          }
        } catch (error) {
          console.error("Discarding invalid pending answer packet:", error);
          await clearPendingIfUnchanged(attemptId, questionId, serialized);
          continue;
        }
        try {
          await validateAndPersistAnswer(tx, attemptId, answer, receivedAt);
        } catch (error) {
          if (["ATTEMPT_CLOSED", "ATTEMPT_EXPIRED", "INVALID_QUESTION", "INVALID_OPTION", "INVALID_ANSWER_TYPE"].includes(error.code)) {
            console.warn(`Discarding unpersistable answer for attempt ${attemptId}: ${error.message}`);
            continue;
          }
          throw error;
        }
      }
    });

    for (const [questionId, serialized] of updates) {
      await clearPendingIfUnchanged(attemptId, questionId, serialized);
    }
    return true;
  } finally {
    await redis.eval(releaseLockScript, 1, lockKey, lockToken);
  }
}

export async function flushPendingAnswers() {
  if (!isRedisAvailable()) return 0;
  const attemptIds = await redis.smembers(pendingSetKey);
  let flushed = 0;
  for (const attemptId of attemptIds) {
    if (await flushAttemptAnswers(attemptId)) flushed += 1;
  }
  return flushed;
}

export async function saveStudentAnswer(attemptId, studentId, value) {
  const parsed = answerPayloadSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(
      400,
      "Invalid answer packet",
      "VALIDATION_ERROR",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }))
    );
  }

  const activeAttempt = await getAttemptRecord(attemptId, studentId);
  if (
    activeAttempt.status !== "IN_PROGRESS" ||
    activeAttempt.expiresAt <= new Date()
  ) {
    if (activeAttempt.status === "IN_PROGRESS") {
      await finalizeAttempt(attemptId, { auto: true });
    }
    throw new ApiError(409, "This examination attempt is no longer active", "ATTEMPT_CLOSED");
  }

  if (isRedisAvailable()) {
    try {
      const { questionId, ...answer } = parsed.data;
      await redis.hset(
        pendingKey(attemptId),
        questionId,
        JSON.stringify({ ...answer, receivedAt: new Date().toISOString() })
      );
      await redis.sadd(pendingSetKey, attemptId);
      await redis.expire(pendingKey(attemptId), 60 * 60 * 24);
      const flushed = await flushAttemptAnswers(attemptId);
      if (!flushed) {
        const saved = await persistAnswer(attemptId, parsed.data);
        return { answer: saved, persistence: "postgresql" };
      }
    } catch (error) {
      console.error("Redis answer synchronization failed; persisting directly:", error.message);
      const saved = await persistAnswer(attemptId, parsed.data);
      return { answer: saved, persistence: "postgresql" };
    }
  } else {
    const saved = await persistAnswer(attemptId, parsed.data);
    return { answer: saved, persistence: "postgresql" };
  }

  const answer = await prisma.examAnswer.findUnique({
    where: {
      attemptId_questionId: {
        attemptId,
        questionId: parsed.data.questionId,
      },
    },
  });
  if (!answer) {
    throw new ApiError(503, "Answer was not confirmed as persisted", "ANSWER_SYNC_FAILED");
  }
  return { answer, persistence: "postgresql" };
}

async function lockSubmission(attemptId) {
  if (!isRedisAvailable()) return null;
  try {
    const token = randomUUID();
    const acquired = await redis.set(submitLockKey(attemptId), token, "PX", 30000, "NX");
    if (acquired === "OK") return token;
    return false;
  } catch (error) {
    console.error("Redis submission lock failed; relying on database idempotency:", error.message);
    return null;
  }
}

export async function finalizeAttempt(attemptId, { auto = false } = {}) {
  const lockToken = await lockSubmission(attemptId);
  if (lockToken === false) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const current = await prisma.examAttempt.findUnique({
        where: { id: attemptId },
      });
      if (!current || current.status !== "IN_PROGRESS") return current;
    }
    throw new ApiError(409, "Submission is already being processed", "SUBMISSION_IN_PROGRESS");
  }

  try {
    if (isRedisAvailable()) {
      let flushed = false;
      for (let retry = 0; retry < 30 && !flushed; retry += 1) {
        flushed = await flushAttemptAnswers(attemptId);
        if (!flushed) await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (!flushed && (await redis.hlen(pendingKey(attemptId))) > 0) {
        throw new ApiError(
          503,
          "Pending answers could not be synchronized before submission",
          "ANSWER_SYNC_PENDING"
        );
      }
    }
    return await prisma.$transaction(async (tx) => {
      let attempt = await tx.examAttempt.findUnique({
        where: { id: attemptId },
        include: {
          exam: {
            include: {
              questions: { include: { options: true } },
            },
          },
          answers: true,
        },
      });

      if (!attempt) {
        throw new ApiError(404, "Examination attempt not found", "ATTEMPT_NOT_FOUND");
      }
      if (attempt.status !== "IN_PROGRESS") return attempt;

      const submittedAt = new Date();
      const autoSubmitted = auto || submittedAt >= attempt.expiresAt;

      const transitioned = await tx.examAttempt.updateMany({
        where: { id: attemptId, status: "IN_PROGRESS" },
        data: {
          status: autoSubmitted ? "AUTO_SUBMITTED" : "SUBMITTED",
          submittedAt,
        },
      });
      if (transitioned.count !== 1) {
        return tx.examAttempt.findUnique({
          where: { id: attemptId },
          include: { result: true },
        });
      }

      for (const question of attempt.exam.questions) {
        const answer = attempt.answers.find((item) => item.questionId === question.id);
        if (!answer) {
          await tx.examAnswer.create({
            data: {
              attemptId,
              questionId: question.id,
              awardedMarks: question.questionType === "WRITTEN" ? 0 : null,
            },
          });
        } else if (
          question.questionType === "WRITTEN" &&
          !answer.writtenAnswer?.trim() &&
          answer.awardedMarks === null
        ) {
          await tx.examAnswer.update({
            where: { id: answer.id },
            data: { awardedMarks: 0 },
          });
        }
      }

      attempt = await tx.examAttempt.findUnique({
        where: { id: attemptId },
        include: {
          exam: {
            include: {
              questions: { include: { options: true } },
            },
          },
          answers: true,
        },
      });

      await evaluateAttemptInTransaction(tx, attempt);
      return tx.examAttempt.findUnique({
        where: { id: attemptId },
        include: { result: true },
      });
    });
  } finally {
    if (lockToken && isRedisAvailable()) {
      await redis.eval(releaseLockScript, 1, submitLockKey(attemptId), lockToken);
    }
  }
}

export async function submitStudentAttempt(attemptId, studentId) {
  await getAttemptRecord(attemptId, studentId);
  const finalized = await finalizeAttempt(attemptId);
  return {
    attempt: finalized,
    result: finalized?.result || null,
  };
}