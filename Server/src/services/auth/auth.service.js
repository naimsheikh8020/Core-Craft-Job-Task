
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import prisma from "../../config/database.js";
import env from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";
import {
  generateAccessToken,
  generateRefreshToken,
  generateTokenId,
} from "../../utils/generateToken.js";

const SALT_ROUNDS = Number(env.BCRYPT_SALT_ROUNDS || 12);

const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

function getRefreshExpiry() {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  return expiresAt;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function issueTokens(user, familyId = randomUUID()) {
  const tokenId = generateTokenId();

  const accessToken = generateAccessToken(user);

  const refreshToken = generateRefreshToken(
    user.id,
    familyId,
    tokenId
  );

  await prisma.refreshToken.create({
    data: {
      id: tokenId,
      userId: user.id,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiry(),
    },
  });

  return {
    accessToken,
    refreshToken,
    user: publicUser(user),
  };
}

export async function registerStudent({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "Email is already registered",
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "STUDENT",
      isActive: true,
    },
  });

  return issueTokens(user);
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new ApiError(
      401,
      "Invalid email or password",
      "INVALID_CREDENTIALS"
    );
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new ApiError(
      401,
      "Invalid email or password",
      "INVALID_CREDENTIALS"
    );
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      "Your account has been disabled",
      "ACCOUNT_DISABLED"
    );
  }

  return issueTokens(user);
}

export async function refreshUserToken(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(
      401,
      "Refresh token is required",
      "REFRESH_TOKEN_REQUIRED"
    );
  }

  let decoded;

  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(
      401,
      "Refresh token is invalid or expired",
      "INVALID_REFRESH_TOKEN"
    );
  }

  if (
    decoded.type !== "refresh" ||
    !decoded.sub ||
    !decoded.familyId ||
    !decoded.jti
  ) {
    throw new ApiError(
      401,
      "Invalid refresh token",
      "INVALID_REFRESH_TOKEN"
    );
  }

  const tokenHash = hashToken(refreshToken);

  const existingToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
  });

  if (!existingToken) {
    throw new ApiError(
      401,
      "Refresh token is no longer valid",
      "REFRESH_TOKEN_REVOKED"
    );
  }

  if (
    existingToken.revokedAt ||
    existingToken.expiresAt <= new Date()
  ) {
    if (existingToken.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: {
          familyId: existingToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    throw new ApiError(
      401,
      "Refresh token has expired or been revoked",
      "REFRESH_TOKEN_REVOKED"
    );
  }

  if (
    existingToken.userId !== decoded.sub ||
    existingToken.familyId !== decoded.familyId ||
    existingToken.id !== decoded.jti
  ) {
    throw new ApiError(
      401,
      "Invalid refresh token",
      "INVALID_REFRESH_TOKEN"
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
  });

  if (!user || !user.isActive) {
    throw new ApiError(
      401,
      "User account is unavailable",
      "ACCOUNT_UNAVAILABLE"
    );
  }

  const nextTokenId = generateTokenId();

  const nextRefreshToken = generateRefreshToken(
    user.id,
    existingToken.familyId,
    nextTokenId
  );

  const accessToken = generateAccessToken(user);

  const result = await prisma.$transaction(async (tx) => {
    const consumed = await tx.refreshToken.updateMany({
      where: {
        id: existingToken.id,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (consumed.count !== 1) {
      throw new ApiError(
        401,
        "Refresh token has already been used",
        "REFRESH_TOKEN_REUSED"
      );
    }

    await tx.refreshToken.create({
      data: {
        id: nextTokenId,
        userId: user.id,
        familyId: existingToken.familyId,
        tokenHash: hashToken(nextRefreshToken),
        expiresAt: getRefreshExpiry(),
      },
    });

    return {
      accessToken,
      refreshToken: nextRefreshToken,
      user: publicUser(user),
    };
  });

  return result;
}

export async function logoutUser(refreshToken) {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: {
        tokenHash: hashToken(refreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}

export async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || !user.isActive) {
    throw new ApiError(
      404,
      "User account not found",
      "USER_NOT_FOUND"
    );
  }

  return publicUser(user);
}
