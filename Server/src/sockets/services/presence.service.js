import prisma from "../../config/database.js";
import redis, { isRedisAvailable } from "../../config/redis.js";
import ApiError from "../../utils/ApiError.js";
import { assertExamAccess } from "../../utils/authorization.js";
import { recordProctorEvent } from "./proctoring.service.js";

const localPresence = new Map();
const presenceTtlSeconds = 45;
const presenceSetKey = (examId) => `cc:presence:exam:${examId}`;
const presenceKey = (attemptId) => `cc:presence:attempt:${attemptId}`;
const instructorRoom = (examId) => `exam:instructors:${examId}`;

export async function recordHeartbeat(io, socket, attemptId) {
  if (socket.user.role !== "STUDENT") {
    throw new ApiError(403, "Only students can send exam heartbeats", "FORBIDDEN");
  }

  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, studentId: socket.user.id },
    include: {
      exam: { select: { id: true } },
      student: { select: { id: true, name: true, email: true } },
    },
  });
  if (!attempt || attempt.status !== "IN_PROGRESS") {
    throw new ApiError(404, "Active examination attempt not found", "ATTEMPT_NOT_FOUND");
  }
  if (attempt.expiresAt <= new Date()) {
    throw new ApiError(409, "Examination attempt has expired", "ATTEMPT_EXPIRED");
  }
  const previousPresence = localPresence.get(attemptId);
  const newConnection = !previousPresence || previousPresence.socketId !== socket.id;

  const ipAddress = socket.handshake.address || null;
  const previousIp = attempt.clientIp;
  const now = new Date();
  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: { lastHeartbeatAt: now, ...(ipAddress && { clientIp: ipAddress }) },
  });

  if (previousIp && ipAddress && previousIp !== ipAddress) {
    const event = await recordProctorEvent({
      attemptId,
      studentId: socket.user.id,
      eventType: "MULTIPLE_LOGIN",
      ipAddress,
      metadata: { previousIp, currentIp: ipAddress },
    });
    io.to(instructorRoom(attempt.examId)).emit("cc:proctor_alert", event);
  }

  const latestEvent = await prisma.proctorEvent.findFirst({
    where: {
      attemptId,
      eventType: { in: ["DISCONNECTED", "RECONNECTED"] },
    },
    orderBy: { createdAt: "desc" },
    select: { eventType: true },
  });
  if (latestEvent?.eventType === "DISCONNECTED") {
    const event = await recordProctorEvent({
      attemptId,
      studentId: socket.user.id,
      eventType: "RECONNECTED",
      ipAddress,
    });
    io.to(instructorRoom(attempt.examId)).emit("cc:proctor_alert", event);
  }

  const presence = {
    attemptId,
    examId: attempt.examId,
    studentId: socket.user.id,
    student: attempt.student,
    socketId: socket.id,
    connectedAt: localPresence.get(attemptId)?.connectedAt || now.toISOString(),
    lastHeartbeatAt: now.toISOString(),
    ipAddress,
  };
  localPresence.set(attemptId, presence);

  if (isRedisAvailable()) {
    await redis.set(
      presenceKey(attemptId),
      JSON.stringify(presence),
      "EX",
      presenceTtlSeconds
    );
    await redis.sadd(presenceSetKey(attempt.examId), attemptId);
  }

  return { ...presence, newConnection };
}

export async function disconnectStudentPresence(io, socket) {
  const attemptId = socket.data.attemptId;
  if (!attemptId || socket.user.role !== "STUDENT") return;

  const presence = localPresence.get(attemptId);
  if (presence && presence.socketId !== socket.id) return;
  localPresence.delete(attemptId);
  if (isRedisAvailable()) {
    await redis.del(presenceKey(attemptId));
    if (presence?.examId) {
      await redis.srem(presenceSetKey(presence.examId), attemptId);
    }
  }

  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, studentId: socket.user.id },
    select: { examId: true },
  });
  if (!attempt) return;

  await prisma.examAttempt.updateMany({
    where: { id: attemptId, status: "IN_PROGRESS" },
    data: { lastHeartbeatAt: new Date() },
  });
  const event = await recordProctorEvent({
    attemptId,
    studentId: socket.user.id,
    eventType: "DISCONNECTED",
    ipAddress: socket.handshake.address,
  });
  io.to(instructorRoom(attempt.examId)).emit("cc:presence_update", {
    attemptId,
    examId: attempt.examId,
    studentId: socket.user.id,
    connected: false,
  });
  io.to(instructorRoom(attempt.examId)).emit("cc:proctor_alert", event);
}

export async function getExamPresence(examId, user) {
  await assertExamAccess(examId, user, { manage: true });
  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
    orderBy: { startedAt: "asc" },
    include: {
      student: { select: { id: true, name: true, email: true } },
    },
  });

  return Promise.all(
    attempts.map(async (attempt) => {
      let presence = localPresence.get(attempt.id) || null;
      if (isRedisAvailable()) {
        const stored = await redis.get(presenceKey(attempt.id));
        if (stored) {
          presence = JSON.parse(stored);
        } else {
          await redis.srem(presenceSetKey(examId), attempt.id);
        }
      }

      return {
        attemptId: attempt.id,
        student: attempt.student,
        attemptStatus: attempt.status,
        connected: Boolean(presence),
        lastHeartbeatAt: attempt.lastHeartbeatAt,
        expiresAt: attempt.expiresAt,
      };
    })
  );
}

export async function summarizeExamPresence(examIds) {
  if (examIds.length === 0) return new Map();

  const summaries = new Map(
    examIds.map((examId) => [
      examId,
      { joinedCount: 0, connectedCount: 0, participatingCount: 0, submittedCount: 0 },
    ])
  );
  const attempts = await prisma.examAttempt.findMany({
    where: { examId: { in: examIds } },
    select: { id: true, examId: true, status: true },
  });
  const storedPresence = isRedisAvailable() && attempts.length
    ? await redis.mget(...attempts.map((attempt) => presenceKey(attempt.id)))
    : [];

  attempts.forEach((attempt, index) => {
    const stored = storedPresence[index];
    const connected = stored
      ? Boolean(JSON.parse(stored))
      : Boolean(localPresence.get(attempt.id));
    const summary = summaries.get(attempt.examId);
    if (!summary) return;

    summary.joinedCount += 1;
    if (connected) {
      summary.connectedCount += 1;
      if (attempt.status === "IN_PROGRESS") summary.participatingCount += 1;
    }
    if (["SUBMITTED", "AUTO_SUBMITTED"].includes(attempt.status)) {
      summary.submittedCount += 1;
    }
  });

  return summaries;
}

export function getInstructorRoom(examId) {
  return instructorRoom(examId);
}