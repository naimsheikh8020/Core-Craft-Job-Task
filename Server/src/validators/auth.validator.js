
export function registerValidator(body) {
  const errors = [];

  if (typeof body.name !== "string" || body.name.trim().length < 2) {
    errors.push({
      field: "name",
      message: "Name must contain at least 2 characters",
    });
  }

  if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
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

  return errors;
}

export function loginValidator(body) {
  const errors = [];

  if (typeof body.email !== "string" || !body.email.trim()) {
    errors.push({
      field: "email",
      message: "Email is required",
    });
  }

  if (typeof body.password !== "string" || !body.password) {
    errors.push({
      field: "password",
      message: "Password is required",
    });
  }

  return errors;
}
