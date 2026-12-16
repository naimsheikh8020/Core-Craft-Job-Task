
export function createUserValidator(body) {
  const errors = [];

  if (typeof body.name !== "string" || body.name.trim().length < 2) {
    errors.push({
      field: "name",
      message: "Name must contain at least 2 characters",
    });
  }

  if (
    typeof body.email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    errors.push({
      field: "email",
      message: "Enter a valid email address",
    });
  }

  if (typeof body.password !== "string" || body.password.length < 8) {
    errors.push({
      field: "password",
      message: "Password must contain at least 8 characters",
    });
  }

  if (!["INSTRUCTOR", "STUDENT"].includes(body.role)) {
    errors.push({
      field: "role",
      message: "Role must be INSTRUCTOR or STUDENT",
    });
  }

  return errors;
}
