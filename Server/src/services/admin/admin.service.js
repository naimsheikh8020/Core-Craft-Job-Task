
import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { getPagination } from "../../utils/pagination.js";

const SALT_ROUNDS = 12;

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function createUserByAdmin({
  name,
  email,
  password,
  role,
}) {
  if (!["INSTRUCTOR", "STUDENT"].includes(role)) {
    throw new ApiError(
      400,
      "Admin can create only instructors and students",
      "INVALID_USER_ROLE"
    );
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "Email is already registered",
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      isActive: true,
    },
  });

  return publicUser(user);
}

export async function getAdminDashboard() {
  const [
    totalStudents,
    totalInstructors,
    totalBatches,
    activeExams,
    completedExams,
    recentUsers,
    recentBatches,
    recentExams,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "INSTRUCTOR" } }),
    prisma.batch.count(),
    prisma.exam.count({ where: { status: "LIVE" } }),
    prisma.exam.count({ where: { status: "COMPLETED" } }),
    prisma.user.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, role: true, createdAt: true },
    }),
    prisma.batch.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, createdAt: true },
    }),
    prisma.exam.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, createdAt: true },
    }),
  ]);

  const recentActivities = [
    ...recentUsers.map((user) => ({
      id: `user:${user.id}`,
      type: "USER_CREATED",
      description: `${user.role.toLowerCase()} account created: ${user.name}`,
      createdAt: user.createdAt,
    })),
    ...recentBatches.map((batch) => ({
      id: `batch:${batch.id}`,
      type: "BATCH_CREATED",
      description: `Batch created: ${batch.name}`,
      createdAt: batch.createdAt,
    })),
    ...recentExams.map((exam) => ({
      id: `exam:${exam.id}`,
      type: "EXAM_CREATED",
      description: `Examination created: ${exam.title}`,
      createdAt: exam.createdAt,
    })),
  ]
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, 10);

  return {
    totalStudents,
    totalInstructors,
    totalBatches,
    activeExams,
    completedExams,
    recentActivities,
  };
}

export async function listUsers(query) {
  const { page, pageSize, skip, take } = getPagination(query);
  const where = {};

  if (["ADMIN", "INSTRUCTOR", "STUDENT"].includes(query.role)) {
    where.role = query.role;
  }

  if (query.isActive === "true" || query.isActive === "false") {
    where.isActive = query.isActive === "true";
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        studentBatches: {
          select: {
            status: true,
            batch: { select: { id: true, name: true, code: true } },
          },
        },
        instructorBatches: {
          select: {
            batch: { select: { id: true, name: true, code: true } },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function updateUserStatus(userId, actorId, isActive) {
  if (userId === actorId) {
    throw new ApiError(400, "You cannot change your own account status", "INVALID_STATUS_CHANGE");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!user || user.role === "ADMIN") {
    throw new ApiError(404, "Managed user not found", "USER_NOT_FOUND");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { isActive },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
}
