
import ApiError from "../utils/ApiError.js";

function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";
  let code = error.code || "INTERNAL_SERVER_ERROR";
  let errors = error.errors || [];

  // Prisma unique constraint violation
  if (error.code === "P2002") {
    statusCode = 409;
    message = "A record with this information already exists";
    code = "DUPLICATE_RECORD";
  }

  // Prisma record not found
  if (error.code === "P2025") {
    statusCode = 404;
    message = "Requested record was not found";
    code = "RECORD_NOT_FOUND";
  }

  // Invalid JSON request body
  if (error instanceof SyntaxError && error.status === 400) {
    statusCode = 400;
    message = "Invalid JSON request body";
    code = "INVALID_JSON";
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  return res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      message,
      code,
      ...(errors.length > 0 && { errors }),
    },
    meta: null,
  });
}

export default errorMiddleware;
