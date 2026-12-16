import assert from "node:assert/strict";
import test from "node:test";

import {
  loginValidator,
  registerValidator,
} from "./auth.validator.js";
import { createUserValidator } from "./admin.validator.js";

test("registration validates name, email, password, and ignores supplied role", () => {
  const maximumLengthName = "A".repeat(150);

  assert.deepEqual(
    registerValidator({
      name: maximumLengthName,
      email: "alex@example.com",
      password: "12345678",
      role: "ADMIN",
    }),
    []
  );

  assert.deepEqual(
    registerValidator({
      name: "A",
      email: "invalid-email",
      password: "1234567",
    }).map(({ field }) => field),
    ["name", "email", "password"]
  );
  assert.deepEqual(
    registerValidator({
      name: `${maximumLengthName}A`,
      email: "alex@example.com",
      password: "12345678",
    }).map(({ field }) => field),
    ["name"]
  );
});

test("login requires a valid email and a non-empty password", () => {
  assert.deepEqual(
    loginValidator({ email: "user@example.com", password: "secret" }),
    []
  );
  assert.deepEqual(
    loginValidator({ email: "invalid-email", password: "" }).map(
      ({ field }) => field
    ),
    ["email", "password"]
  );
});

test("admin user creation only permits instructor and student roles", () => {
  const user = {
    name: "Alex Student",
    email: "alex@example.com",
    password: "password123",
  };

  assert.deepEqual(
    createUserValidator({ ...user, role: "INSTRUCTOR" }),
    []
  );
  assert.deepEqual(
    createUserValidator({ ...user, role: "ADMIN" }).map(
      ({ field }) => field
    ),
    ["role"]
  );
});
