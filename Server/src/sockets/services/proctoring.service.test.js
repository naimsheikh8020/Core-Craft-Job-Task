import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";
const { serializeProctorEvent } = await import("./proctoring.service.js");

test("proctor event IDs are JSON-safe strings", () => {
  const event = serializeProctorEvent({ id: 42n, eventType: "TAB_SWITCH" });

  assert.equal(event.id, "42");
  assert.doesNotThrow(() => JSON.stringify(event));
});
