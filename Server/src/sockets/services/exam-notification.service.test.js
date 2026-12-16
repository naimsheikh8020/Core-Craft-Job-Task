import assert from "node:assert/strict";
import test from "node:test";
import { notifyBatchExamLive } from "./exam-notification.service.js";

test("live exam notification is delivered to its batch room without questions", () => {
  let emitted;
  const io = {
    to(room) {
      assert.equal(room, "batch:students:batch-id");
      return {
        emit(event, payload) {
          emitted = { event, payload };
        },
      };
    },
  };

  notifyBatchExamLive(io, {
    id: "exam-id",
    batchId: "batch-id",
    title: "Test exam",
    status: "LIVE",
    startTime: new Date(),
    endTime: new Date(),
    durationSeconds: 60,
    totalMarks: 4,
    questions: [{ correctAnswer: "private" }],
  });

  assert.equal(emitted.event, "cc:exam_live");
  assert.equal(emitted.payload.id, "exam-id");
  assert.equal(emitted.payload.status, "LIVE");
  assert.equal("questions" in emitted.payload, false);
});
