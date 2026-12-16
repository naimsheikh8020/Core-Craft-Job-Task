import prisma from "../config/database.js";
import ApiError from "./ApiError.js";

export async function assertBatchAccess(batchId, user, { manage = false } = {}) {
  const where = { id: batchId };

  if (user.role === "INSTRUCTOR") {
    where.instructors = { some: { instructorId: user.id } };
  } else if (user.role === "STUDENT" && !manage) {
    where.students = {
      some: { studentId: user.id, status: "ACTIVE" },
    };
  } else if (user.role !== "ADMIN") {
    throw new ApiError(403, "You do not have access to this batch", "FORBIDDEN");
  }

  const batch = await prisma.batch.findFirst({ where });
  if (!batch) {
    throw new ApiError(404, "Batch not found", "BATCH_NOT_FOUND");
  }

  return batch;
}

export async function assertExamAccess(examId, user, { manage = false } = {}) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { batch: { select: { id: true } } },
  });

  if (!exam) {
    throw new ApiError(404, "Examination not found", "EXAM_NOT_FOUND");
  }

  await assertBatchAccess(exam.batchId, user, { manage });
  return exam;
}
