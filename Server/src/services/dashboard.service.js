import prisma from "../config/database.js";
import { getAdminDashboard } from "./admin/admin.service.js";
import { getExamPresence } from "../sockets/services/presence.service.js";

export async function getDashboard(user) {
  if (user.role === "ADMIN") return getAdminDashboard();

  const now = new Date();
  if (user.role === "INSTRUCTOR") {
    const assignedBatchFilter = {
      instructors: { some: { instructorId: user.id } },
    };
    const [
      batches,
      assignedStudents,
      activeExams,
      liveExamRecords,
      upcomingExams,
      completedExams,
      pendingEvaluations,
      recentExams,
    ] = await Promise.all([
      prisma.batch.findMany({
        where: assignedBatchFilter,
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          _count: { select: { students: true, exams: true } },
        },
      }),
      prisma.batchStudent.findMany({
        where: { batch: assignedBatchFilter, status: "ACTIVE" },
        distinct: ["studentId"],
        select: { studentId: true },
      }),
      prisma.exam.count({ where: { batch: assignedBatchFilter, status: "LIVE" } }),
      prisma.exam.findMany({
        where: { batch: assignedBatchFilter, status: "LIVE" },
        orderBy: { startTime: "asc" },
        take: 8,
        include: { batch: { select: { id: true, name: true, code: true } } },
      }),
      prisma.exam.findMany({
        where: {
          batch: assignedBatchFilter,
          status: "SCHEDULED",
          startTime: { gte: now },
        },
        orderBy: { startTime: "asc" },
        take: 8,
        include: { batch: { select: { name: true } } },
      }),
      prisma.exam.count({
        where: { batch: assignedBatchFilter, status: "COMPLETED" },
      }),
      prisma.examAttempt.count({
        where: {
          exam: { batch: assignedBatchFilter },
          status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
        },
      }),
      prisma.exam.findMany({
        where: { batch: assignedBatchFilter },
        orderBy: { updatedAt: "desc" },
        take: 8,
        select: { id: true, title: true, status: true, updatedAt: true },
      }),
    ]);
    const liveExams = await Promise.all(
      liveExamRecords.map(async (exam) => {
        const presence = await getExamPresence(exam.id, user);
        return {
          ...exam,
          joinedCount: presence.length,
          connectedCount: presence.filter((student) => student.connected).length,
          participatingCount: presence.filter(
            (student) => student.connected && student.attemptStatus === "IN_PROGRESS"
          ).length,
          submittedCount: presence.filter(
            (student) => ["SUBMITTED", "AUTO_SUBMITTED"].includes(student.attemptStatus)
          ).length,
        };
      })
    );

    return {
      role: user.role,
      totalBatches: await prisma.batch.count({ where: assignedBatchFilter }),
      totalStudents: assignedStudents.length,
      activeExams,
      liveExams,
      upcomingExams,
      completedExams,
      pendingEvaluations,
      batches,
      recentActivities: recentExams.map((exam) => ({
        id: exam.id,
        type: `EXAM_${exam.status}`,
        description: `${exam.title} is ${exam.status.toLowerCase()}`,
        createdAt: exam.updatedAt,
      })),
    };
  }

  const enrolledBatchFilter = {
    students: { some: { studentId: user.id, status: "ACTIVE" } },
  };
  const studentAttemptFilter = { studentId: user.id };
  const [
    batches,
    upcomingExams,
    liveExams,
    activeExams,
    completedExams,
    recentResults,
    publishedResults,
  ] = await Promise.all([
    prisma.batch.findMany({
      where: enrolledBatchFilter,
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        instructors: {
          select: {
            instructor: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.exam.findMany({
      where: {
        batch: enrolledBatchFilter,
        status: "SCHEDULED",
        startTime: { gte: now },
      },
      orderBy: { startTime: "asc" },
      take: 8,
      include: { batch: { select: { id: true, name: true } } },
    }),
    prisma.exam.findMany({
      where: {
        batch: enrolledBatchFilter,
        status: "LIVE",
        endTime: { gt: now },
      },
      orderBy: { startTime: "desc" },
      take: 8,
      include: { batch: { select: { id: true, name: true, code: true } } },
    }),
    prisma.examAttempt.findMany({
      where: {
        ...studentAttemptFilter,
        status: "IN_PROGRESS",
      },
      orderBy: { expiresAt: "asc" },
      include: {
        exam: { select: { id: true, title: true, startTime: true, endTime: true } },
      },
    }),
    prisma.examAttempt.count({
      where: {
        ...studentAttemptFilter,
        status: { in: ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"] },
      },
    }),
    prisma.examResult.findMany({
      where: {
        studentId: user.id,
        exam: { publishedAt: { not: null } },
      },
      orderBy: { evaluatedAt: "desc" },
      take: 5,
      include: {
        exam: {
          select: {
            id: true,
            title: true,
            totalMarks: true,
            passingMarks: true,
            publishedAt: true,
          },
        },
      },
    }),
    prisma.examResult.findMany({
      where: {
        studentId: user.id,
        exam: { publishedAt: { not: null } },
      },
      select: { percentage: true },
    }),
  ]);

  const averagePercentage = publishedResults.length
    ? publishedResults.reduce((sum, result) => sum + Number(result.percentage), 0) /
      publishedResults.length
    : null;

  return {
    role: user.role,
    enrolledBatches: batches,
    upcomingExams,
    liveExams,
    activeExams,
    completedExams,
    recentResults,
    academicPerformance: {
      publishedResults: publishedResults.length,
      averagePercentage,
    },
  };
}
