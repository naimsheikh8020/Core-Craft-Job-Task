import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { assertBatchAccess } from "../../utils/authorization.js";
import { getPagination } from "../../utils/pagination.js";

function batchScope(user) {
  if (user.role === "ADMIN") return {};
  if (user.role === "INSTRUCTOR") {
    return { instructors: { some: { instructorId: user.id } } };
  }
  return {
    students: {
      some: { studentId: user.id, status: "ACTIVE" },
    },
  };
}

function validateBatchDates(startDate, endDate) {
  if (startDate && endDate && startDate >= endDate) {
    throw new ApiError(400, "End date must be after start date", "INVALID_BATCH_DATES");
  }
}

export async function listBatches(user, query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const where = { ...batchScope(user) };

  if (["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"].includes(query.status)) {
    where.status = query.status;
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { code: { contains: search, mode: "insensitive" } },
    ];
  }

  const [batches, total] = await Promise.all([
    prisma.batch.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { students: true, instructors: true, exams: true } },
        instructors: {
          select: {
            instructor: { select: { id: true, name: true, email: true } },
          },
        },
      },
    }),
    prisma.batch.count({ where }),
  ]);

  return {
    batches,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getBatch(batchId, user) {
  await assertBatchAccess(batchId, user);
  return prisma.batch.findUnique({
    where: { id: batchId },
    include: {
      _count: { select: { students: true, instructors: true, exams: true } },
      instructors: {
        select: {
          instructor: { select: { id: true, name: true, email: true } },
        },
      },
      ...(user.role === "STUDENT"
        ? {}
        : {
            students: {
              where: { status: "ACTIVE" },
              select: {
                status: true,
                enrolledAt: true,
                student: {
                  select: { id: true, name: true, email: true, isActive: true },
                },
              },
            },
          }),
    },
  });
}

export async function createBatch(userId, input) {
  validateBatchDates(input.startDate, input.endDate);
  return prisma.batch.create({
    data: {
      ...input,
      code: input.code.trim().toUpperCase(),
      createdBy: userId,
    },
  });
}

export async function updateBatch(batchId, input) {
  const current = await prisma.batch.findUnique({ where: { id: batchId } });
  if (!current) {
    throw new ApiError(404, "Batch not found", "BATCH_NOT_FOUND");
  }

  const startDate = input.startDate === undefined ? current.startDate : input.startDate;
  const endDate = input.endDate === undefined ? current.endDate : input.endDate;
  validateBatchDates(startDate, endDate);

  return prisma.batch.update({
    where: { id: batchId },
    data: {
      ...input,
      ...(input.code !== undefined && { code: input.code.trim().toUpperCase() }),
    },
  });
}

export async function deleteBatch(batchId) {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    include: { _count: { select: { exams: true } } },
  });

  if (!batch) {
    throw new ApiError(404, "Batch not found", "BATCH_NOT_FOUND");
  }

  if (batch._count.exams > 0) {
    throw new ApiError(409, "Batches with examinations cannot be deleted", "BATCH_HAS_EXAMS");
  }

  await prisma.batch.delete({ where: { id: batchId } });
}

async function assignUsers(batchId, userIds, role) {
  const batchExists = await prisma.batch.findUnique({
    where: { id: batchId },
    select: { id: true },
  });
  if (!batchExists) {
    throw new ApiError(404, "Batch not found", "BATCH_NOT_FOUND");
  }

  const uniqueIds = [...new Set(userIds)];
  const validUsers = await prisma.user.findMany({
    where: { id: { in: uniqueIds }, role, isActive: true },
    select: { id: true },
  });

  if (validUsers.length !== uniqueIds.length) {
    throw new ApiError(400, `All assigned users must be active ${role.toLowerCase()} accounts`, "INVALID_ASSIGNMENT");
  }

  await prisma.$transaction(async (tx) => {
    if (role === "INSTRUCTOR") {
      await tx.batchInstructor.deleteMany({ where: { batchId } });
      if (uniqueIds.length) {
        await tx.batchInstructor.createMany({
          data: uniqueIds.map((instructorId) => ({ batchId, instructorId })),
          skipDuplicates: true,
        });
      }
    } else {
      await tx.batchStudent.deleteMany({ where: { batchId } });
      if (uniqueIds.length) {
        await tx.batchStudent.createMany({
          data: uniqueIds.map((studentId) => ({ batchId, studentId, status: "ACTIVE" })),
          skipDuplicates: true,
        });
      }
    }
  });
}

export async function assignBatchInstructors(batchId, userIds, user) {
  await assignUsers(batchId, userIds, "INSTRUCTOR");
  return getBatch(batchId, user);
}

export async function assignBatchStudents(batchId, userIds, user) {
  await assignUsers(batchId, userIds, "STUDENT");
  return getBatch(batchId, user);
}