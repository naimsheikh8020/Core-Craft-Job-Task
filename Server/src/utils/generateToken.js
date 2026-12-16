import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import env from "../config/env.js";

export function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    }
  );
}

export function generateRefreshToken(userId, familyId, tokenId) {
  return jwt.sign(
    {
      sub: userId,
      familyId,
      jti: tokenId,
      type: "refresh",
    },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    }
  );
}

export function generateTokenId() {
  return randomUUID();
}