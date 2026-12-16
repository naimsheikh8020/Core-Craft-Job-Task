import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";

const { isAutoPublishableMcqExam } = await import("./result.service.js");
const now = new Date("2025-01-02T12:00:00.000Z");

function eligibleExam(overrides = {}) {
  return {
    status: "COMPLETED",
    publishedAt: null,
    endTime: new Date("2025-01-02T11:00:00.000Z"),
    questions: [{ questionType: "MCQ" }],
    attempts: [{ status: "EVALUATED" }],
    ...overrides,
  };
}

test("allows automatic release for completed MCQ-only exams with evaluated attempts", () => {
  assert.equal(isAutoPublishableMcqExam(eligibleExam(), now), true);
});

test("does not automatically release written or incomplete exam results", () => {
  assert.equal(
    isAutoPublishableMcqExam(
      eligibleExam({ questions: [{ questionType: "WRITTEN" }] }),
      now
    ),
    false
  );
  assert.equal(
    isAutoPublishableMcqExam(
      eligibleExam({ attempts: [{ status: "IN_PROGRESS" }] }),
      now
    ),
    false
  );
  assert.equal(isAutoPublishableMcqExam(eligibleExam({ attempts: [] }), now), false);
});

test("does not automatically release results before exam end or after publication", () => {
  assert.equal(
    isAutoPublishableMcqExam(
      eligibleExam({ endTime: new Date("2025-01-02T13:00:00.000Z") }),
      now
    ),
    false
  );
  assert.equal(
    isAutoPublishableMcqExam(
      eligibleExam({ publishedAt: new Date("2025-01-02T11:30:00.000Z") }),
      now
    ),
    false
  );
});
