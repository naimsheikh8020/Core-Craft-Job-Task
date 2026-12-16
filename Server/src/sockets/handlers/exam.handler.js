import { z } from "zod";
import ApiError from "../../utils/ApiError.js";
import { getStudentAttempt, saveStudentAnswer } from "../../services/submission/submission.service.js";
import { assertExamAccess } from "../../utils/authorization.js";
import { getInstructorRoom, recordHeartbeat } from "../services/presence.service.js";
import { recordClientProctorSignal } from "../services/proctoring.service.js";

const joinSchema = z.object({
  attemptId: z.string().uuid().optional(),
  examId: z.string().uuid().optional(),
}).refine((value) => Boolean(value.attemptId || value.examId));

const answerSchema = z.object({
  attemptId: z.string().uuid(),
  questionId: z.string().uuid(),
  selectedOptionId: z.string().uuid().nullable().optional(),
  writtenAnswer: z.string().max(50000).nullable().optional(),
  clientRevision: z.number().int().positive().optional(),
});

const proctorSchema = z.object({
  attemptId: z.string().uuid(),
  eventType: z.enum([
    "TAB_SWITCH",
    "WINDOW_BLUR",
    "FULLSCREEN_EXIT",
    "COPY_ATTEMPT",
    "PASTE_ATTEMPT",
  ]),
  details: z.string().max(500).optional(),
});

export function registerExamHandlers(io, socket) {
  socket.on("cc:attempt:join", async (payload) => {
    const parsed = joinSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit("cc:sync_error", { message: "Invalid exam room request", code: "VALIDATION_ERROR" });
      return;
    }

    try {
      if (socket.user.role === "STUDENT") {
        if (!parsed.data.attemptId) {
          throw new ApiError(400, "Student sockets must join with an attempt ID", "ATTEMPT_REQUIRED");
        }
        const attempt = await getStudentAttempt(parsed.data.attemptId, socket.user.id);
        if (attempt.status !== "IN_PROGRESS") {
          socket.emit("cc:submission_update", {
            attemptId: attempt.id,
            status: attempt.status,
          });
          return;
        }
        socket.data.attemptId = attempt.id;
        socket.data.examId = attempt.exam.id;
        socket.join(`attempt:${attempt.id}`);
        socket.emit("cc:attempt_state", attempt);
        const presence = await recordHeartbeat(io, socket, attempt.id);
        if (presence.newConnection) {
          io.to(getInstructorRoom(attempt.exam.id)).emit("cc:presence_update", {
            ...presence,
            connected: true,
          });
        }
      } else {
        if (!parsed.data.examId) {
          throw new ApiError(400, "Instructor sockets must join with an exam ID", "EXAM_REQUIRED");
        }
        await assertExamAccess(parsed.data.examId, socket.user, { manage: true });
        const room = getInstructorRoom(parsed.data.examId);
        socket.data.examId = parsed.data.examId;
        socket.join(room);
        socket.emit("cc:monitoring_joined", { examId: parsed.data.examId });
      }
    } catch (error) {
      socket.emit("cc:sync_error", {
        message: error.statusCode ? error.message : "Could not join examination room",
        code: error.code || "EXAM_ROOM_FAILED",
      });
      if (!error.statusCode) console.error("Could not join exam room:", error);
    }
  });

  socket.on("cc:answer_update", async (payload) => {
    const parsed = answerSchema.safeParse(payload);
    if (!parsed.success || socket.user.role !== "STUDENT") {
      socket.emit("cc:sync_error", {
        message: "Invalid answer packet",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    try {
      const { attemptId, clientRevision, ...answerInput } = parsed.data;
      const result = await saveStudentAnswer(attemptId, socket.user.id, {
        ...answerInput,
        clientRevision,
      });
      socket.emit("cc:sync_ack", {
        attemptId,
        questionId: answerInput.questionId,
        clientRevision,
        version: result.answer.version,
        persistedAt: result.answer.updatedAt,
      });
    } catch (error) {
      if (error.code === "ATTEMPT_CLOSED") {
        try {
          const attempt = await getStudentAttempt(parsed.data.attemptId, socket.user.id);
          if (attempt.status !== "IN_PROGRESS") {
            socket.emit("cc:submission_update", {
              attemptId: attempt.id,
              status: attempt.status,
            });
            return;
          }
        } catch (stateError) {
          if (!stateError.statusCode) {
            console.error("Could not check closed examination attempt:", stateError);
          }
        }
      }
      socket.emit("cc:sync_error", {
        message: error.statusCode ? error.message : "Answer could not be synchronized",
        code: error.code || "ANSWER_SYNC_FAILED",
      });
      if (!error.statusCode) console.error("Answer synchronization failed:", error);
    }
  });

  socket.on("cc:proctor_event", async (payload) => {
    const parsed = proctorSchema.safeParse(payload);
    if (!parsed.success || socket.user.role !== "STUDENT") {
      socket.emit("cc:sync_error", {
        message: "Invalid proctoring event",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    try {
      const event = await recordClientProctorSignal({
        attemptId: parsed.data.attemptId,
        studentId: socket.user.id,
        eventType: parsed.data.eventType,
        ipAddress: socket.handshake.address,
        metadata: parsed.data.details ? { details: parsed.data.details } : undefined,
      });
      const attempt = await getStudentAttempt(parsed.data.attemptId, socket.user.id);
      io.to(getInstructorRoom(attempt.exam.id)).emit("cc:proctor_alert", event);
    } catch (error) {
      socket.emit("cc:sync_error", {
        message: error.statusCode ? error.message : "Proctoring event could not be stored",
        code: error.code || "PROCTOR_EVENT_FAILED",
      });
      if (!error.statusCode) console.error("Proctoring event failed:", error);
    }
  });
}