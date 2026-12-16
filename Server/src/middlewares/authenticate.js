
import jwt from "jsonwebtoken";
import env from "../config/env.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.accessToken;

  if (!token) {
    throw new ApiError(
      401,
      "Authentication required",
      "UNAUTHENTICATED"
    );
  }

  let decoded;

  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    throw new ApiError(
      401,
      "Access token is invalid or expired",
      "INVALID_ACCESS_TOKEN"
    );
  }

  if (!decoded.sub || !decoded.role) {
    throw new ApiError(
      401,
      "Invalid access token",
      "INVALID_ACCESS_TOKEN"
    );
  }

  req.user = {
    id: decoded.sub,
    role: decoded.role,
  };

  next();
});

export default authenticate;
