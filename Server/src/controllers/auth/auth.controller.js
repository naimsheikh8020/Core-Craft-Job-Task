
import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";

import {
  registerStudent,
  loginUser,
  refreshUserToken,
  logoutUser,
  getCurrentUser,
} from "../../services/auth/auth.service.js";

import env from "../../config/env.js";

const isProduction = env.NODE_ENV === "production";
const sameSite = isProduction ? "none" : "lax";

const accessCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite,
  path: "/",
  maxAge: 15 * 60 * 1000,
};

const refreshCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite,
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setAuthCookies(res, tokens) {
  res.cookie(
    "accessToken",
    tokens.accessToken,
    accessCookieOptions
  );

  res.cookie(
    "refreshToken",
    tokens.refreshToken,
    refreshCookieOptions
  );
}

function clearAuthCookies(res) {
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: isProduction,
    sameSite,
    path: "/",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: isProduction,
    sameSite,
    path: "/api/auth",
  });
}

export const register = asyncHandler(async (req, res) => {
  const tokens = await registerStudent(req.body);

  setAuthCookies(res, tokens);

  return res.status(201).json(
    new ApiResponse(
      201,
      tokens.user,
      "Student registered successfully"
    )
  );
});

export const login = asyncHandler(async (req, res) => {
  const tokens = await loginUser(req.body);

  setAuthCookies(res, tokens);

  return res.status(200).json(
    new ApiResponse(
      200,
      tokens.user,
      "Login successful"
    )
  );
});

export const refresh = asyncHandler(async (req, res) => {
  const tokens = await refreshUserToken(
    req.cookies?.refreshToken
  );

  setAuthCookies(res, tokens);

  return res.status(200).json(
    new ApiResponse(
      200,
      tokens.user,
      "Token refreshed successfully"
    )
  );
});

export const logout = asyncHandler(async (req, res) => {
  await logoutUser(req.cookies?.refreshToken);

  clearAuthCookies(res);

  return res.status(200).json(
    new ApiResponse(200, null, "Logout successful")
  );
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);

  return res.status(200).json(
    new ApiResponse(200, user, "User retrieved successfully")
  );
});
