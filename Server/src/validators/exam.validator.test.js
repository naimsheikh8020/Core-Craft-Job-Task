import assert from "node:assert/strict";
import test from "node:test";
import { examStatusValidator } from "./exam.validator.js";

test("exam status validator accepts a live transition and rejects unsupported states", () => {
  assert.deepEqual(examStatusValidator({ status: "LIVE" }), []);
  assert.deepEqual(examStatusValidator({ status: "SCHEDULED" }), []);
  assert.notDeepEqual(examStatusValidator({ status: "EVALUATED" }), []);
});
