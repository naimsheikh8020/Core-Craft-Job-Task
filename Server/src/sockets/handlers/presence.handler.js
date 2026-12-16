import { z } from "zod";
import { disconnectStudentPresence, recordHeartbeat } from "../services/presence.service.js";

const heartbeatSchema = z.object({
  attemptId: z.string().uuid(),
});

export function registerPresenceHandlers(io, socket) {
  socket.on("cc:heartbeat", async (payload) => {
    const parsed = heartbeatSchema.safeParse(payload);
    if (!parsed.success) {
      socket.emit("cc:sync_error", {
        message: "Invalid heartbeat packet",
        code: "VALIDATION_ERROR",
      });
      return;
    }

    try {
      const presence = await recordHeartbeat(io, socket, parsed.data.attemptId);
      socket.data.attemptId = parsed.data.attemptId;
      socket.join(`attempt:${parsed.data.attemptId}`);
      if (presence.newConnection) {
        io.to(`exam:instructors:${presence.examId}`).emit("cc:presence_update", {
          ...presence,
          connected: true,
        });
      }
    } catch (error) {
      socket.emit("cc:sync_error", {
        message: error.statusCode ? error.message : "Heartbeat could not be recorded",
        code: error.code || "PRESENCE_SYNC_FAILED",
      });
      if (!error.statusCode) console.error("Heartbeat failed:", error);
    }
  });

  socket.on("disconnect", async () => {
    try {
      await disconnectStudentPresence(io, socket);
    } catch (error) {
      console.error("Could not record student disconnect:", error);
    }
  });
}