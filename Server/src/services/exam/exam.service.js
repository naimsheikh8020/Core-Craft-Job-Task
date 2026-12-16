import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { assertBatchAccess, assertExamAccess } from "../../utils/authorization.js";
import { getPagination } from "../../utils/pagination.js";

function assertExamWindow(startTime, endTime, durationSeconds, totalMarks, passingMarks) {
  if (startTime >= endTime) {
    throw new ApiError(400, "End time must be after start time", "INVALID_EXAM_WINDOW");
  }
  if (durationSeconds <= 0 || durationSeconds > 86400) {
    throw new ApiError(400, "Duration must be between 1 second and 24 hours", "INVALID_EXAM_DURATION");
  }
  if (passingMarks < 0 || passingMarks > totalMarks) {
    throw new ApiError(400, "Passing marks must be between zero and total marks", "INVALID_PASSING_MARKS");
  }
}

function assertExamQuestions(exam) {
  if (exam._count.questions === 0) {
    throw new ApiError(409, "Add questions before publishing the examination", "EXAM_NOT_PUBLISHABLE");
  }

  const marks = exam.questions.reduce((sum, question) => sum + Number(question.marks), 0);
  if (Math.abs(marks - Number(exam.totalMarks)) > 0.001) {
    throw new ApiError(400, "Question marks must equal the examination total", "EXAM_MARKS_MISMATCH");
  }

  for (const question of exam.questions) {
    if (
      question.questionType === "MCQ" &&
      (question.options.length !== 4 ||
        question.options.filter((option) => option.isCorrect).length !== 1)
    ) {
      throw new ApiError(
        400,
        "Each MCQ must have exactly four options and one correct answer",
        "INVALID_MCQ_CONFIGURATION"
      );
    }
  }
}

function listScope(user) {
  if (user.role === "ADMIN") return {};
  if (user.role === "INSTRUCTOR") {
    return { batch: { instructors: { some: { instructorId: user.id } } } };
  }
  return {
    batch: {
      students: {
        some: { studentId: user.id, status: "ACTIVE" },
      },
    },
    status: { in: ["SCHEDULED", "LIVE", "COMPLETED"] },
  };
}

export async function listExams(user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const where = { ...listScope(user) };

  if (
    user.role !== "STUDENT" &&
    ["DRAFT", "SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"].includes(query.status)
  ) {
    where.status = query.status;
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    where.title = { contains: search, mode: "insensitive" };
  }

  const [exams, total] = await Promise.all([
    prisma.exam.findMany({
      where,
      skip,
      take,
      orderBy: user.role === "INSTRUCTOR"
        ? [{ createdAt: "desc" }, { id: "desc" }]
        : { startTime: "asc" },
      include: {
        batch: { select: { id: true, name: true, code: true } },
        _count: { select: { questions: true, attempts: true } },
      },
    }),
    prisma.exam.count({ where }),
  ]);

  return {
    exams,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getExam(examId, user) {
  await assertExamAccess(examId, user);
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      batch: { select: { id: true, name: true, code: true } },
      questions: {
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
      },
    },
  });

  if (user.role === "STUDENT" && !["SCHEDULED", "LIVE", "COMPLETED"].includes(exam.status)) {
    throw new ApiError(404, "Examination not found", "EXAM_NOT_FOUND");
  }

  return exam;
}

export async function createExam(user, input) {
  await assertBatchAccess(input.batchId, user, { manage: true });
  assertExamWindow(
    input.startTime,
    input.endTime,
    input.durationSeconds,
    input.totalMarks,
    input.passingMarks
  );

  return prisma.exam.create({
    data: {
      ...input,
      createdBy: user.id,
      status: "DRAFT",
    },
    include: { batch: { select: { id: true, name: true, code: true } } },
  });
}

export async function updateExam(examId, user, input) {
  await assertExamAccess(examId, user, { manage: true });
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { _count: { select: { attempts: true } } },
  });

  if (!["DRAFT", "SCHEDULED"].includes(exam.status) || exam._count.attempts > 0) {
    throw new ApiError(409, "An examination with attempts or a live state cannot be edited", "EXAM_NOT_EDITABLE");
  }

  const data = { ...input };
  const startTime = data.startTime || exam.startTime;
  const endTime = data.endTime || exam.endTime;
  const durationSeconds = data.durationSeconds ?? exam.durationSeconds;
  const totalMarks = data.totalMarks ?? Number(exam.totalMarks);
  const passingMarks = data.passingMarks ?? Number(exam.passingMarks);
  assertExamWindow(startTime, endTime, durationSeconds, totalMarks, passingMarks);

  return prisma.exam.update({ where: { id: examId }, data });
}

export async function setExamStatus(examId, user, status) {
  await assertExamAccess(examId, user, { manage: true });
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      _count: { select: { questions: true } },
      attempts: { where: { status: "IN_PROGRESS" }, select: { id: true } },
      questions: {
        select: {
          marks: true,
          questionType: true,
          options: { select: { isCorrect: true } },
        },
      },
    },
  });

  if (status === "SCHEDULED") {
    if (exam.status !== "DRAFT") {
      throw new ApiError(409, "Only draft examinations can be scheduled", "EXAM_NOT_PUBLISHABLE");
    }
    assertExamQuestions(exam);
    const updated = await prisma.exam.updateMany({
      where: { id: examId, status: "DRAFT" },
      data: { status: "SCHEDULED" },
    });
    if (updated.count !== 1) {
      throw new ApiError(409, "Only draft examinations can be scheduled", "EXAM_NOT_PUBLISHABLE");
    }
    return prisma.exam.findUnique({
      where: { id: examId },
      include: { batch: { select: { id: true, name: true, code: true } } },
    });
  }

  if (status === "LIVE") {
    if (exam.status !== "SCHEDULED") {
      throw new ApiError(409, "Only scheduled examinations can be started", "EXAM_NOT_STARTABLE");
    }
    assertExamQuestions(exam);

    const now = new Date();
    const endTime = new Date(Math.max(
      exam.endTime.getTime(),
      now.getTime() + exam.durationSeconds * 1000
    ));
    const started = await prisma.exam.updateMany({
      where: { id: examId, status: "SCHEDULED" },
      data: { status: "LIVE", startTime: now, endTime },
    });
    if (started.count !== 1) {
      throw new ApiError(409, "This examination has already started", "EXAM_NOT_STARTABLE");
    }
    return prisma.exam.findUnique({
      where: { id: examId },
      include: { batch: { select: { id: true, name: true, code: true } } },
    });
  }

  if (status === "CANCELLED") {
    if (exam.attempts.length > 0) {
      throw new ApiError(409, "An examination with active attempts cannot be cancelled", "EXAM_HAS_ACTIVE_ATTEMPTS");
    }
    return prisma.exam.update({
      where: { id: examId },
      data: { status: "CANCELLED", endedAt: new Date() },
    });
  }

  throw new ApiError(400, "Unsupported examination status", "INVALID_EXAM_STATUS");
}