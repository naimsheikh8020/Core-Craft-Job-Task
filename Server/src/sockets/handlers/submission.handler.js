import { z } from "zod";
import { submitStudentAttempt } from "../../services/submission/submission.service.js";
import { getInstructorRoom } from "../services/presence.service.js";

const submitSchema = z.object({ attemptId: z.string().uuid() });

export function registerSubmissionHandlers(io, socket) {
  socket.on("cc:submit_exam", async (payload) => {
    const parsed = submitSchema.safeParse(payload);
    if (!parsed.success || socket.user.role !== "STUDENT") {
      socket.emit("cc:sync_error", {
        message: "Invalid examination submission",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    try {
      const result = await submitStudentAttempt(parsed.data.attemptId, socket.user.id);
      socket.emit("cc:submission_ack", result);
      const attempt = result.attempt;
      if (attempt?.examId) {
        io.to(getInstructorRoom(attempt.examId)).emit("cc:submission_update", {
          attemptId: attempt.id,
          studentId: socket.user.id,
          status: attempt.status,
        });
      }
    } catch (error) {
      socket.emit("cc:sync_error", {
        message: error.statusCode ? error.message : "Submission could not be completed",
        code: error.code || "SUBMISSION_FAILED",
      });
      if (!error.statusCode) console.error("Exam submission failed:", error);
    }
  });
}