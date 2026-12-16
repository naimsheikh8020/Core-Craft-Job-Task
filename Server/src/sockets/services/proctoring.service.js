import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { assertExamAccess } from "../../utils/authorization.js";

const clientEventTypes = new Set([
  "TAB_SWITCH",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "COPY_ATTEMPT",
  "PASTE_ATTEMPT",
]);

export function serializeProctorEvent(event) {
  return { ...event, id: String(event.id) };
}

export async function recordProctorEvent({
  attemptId,
  studentId,
  eventType,
  ipAddress,
  metadata,
}) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, studentId },
    select: { id: true, examId: true },
  });
  if (!attempt) {
    throw new ApiError(404, "Examination attempt not found", "ATTEMPT_NOT_FOUND");
  }

  const event = await prisma.proctorEvent.create({
    data: {
      attemptId,
      studentId,
      eventType,
      ipAddress: ipAddress || null,
      metadata: metadata || undefined,
    },
    select: {
      id: true,
      attemptId: true,
      studentId: true,
      eventType: true,
      metadata: true,
      createdAt: true,
      student: { select: { id: true, name: true } },
    },
  });
  return serializeProctorEvent(event);
}

export async function recordClientProctorSignal(input) {
  if (!clientEventTypes.has(input.eventType)) {
    throw new ApiError(400, "Unsupported client proctor event", "INVALID_PROCTOR_EVENT");
  }
  return recordProctorEvent(input);
}

export async function listExamProctorEvents(examId, user) {
  await assertExamAccess(examId, user, { manage: true });
  const events = await prisma.proctorEvent.findMany({
    where: { attempt: { examId } },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      attemptId: true,
      eventType: true,
      ipAddress: true,
      metadata: true,
      createdAt: true,
      student: { select: { id: true, name: true } },
    },
  });
  return events.map(serializeProctorEvent);
}