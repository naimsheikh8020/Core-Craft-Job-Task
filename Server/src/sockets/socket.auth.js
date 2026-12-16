import jwt from "jsonwebtoken";
import env from "../config/env.js";
import prisma from "../config/database.js";
import { getStudentBatchRoom } from "./services/exam-notification.service.js";

function accessTokenFromCookieHeader(header = "") {
  const accessCookie = header
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith("accessToken="));
  return accessCookie
    ? accessCookie.slice("accessToken=".length)
    : null;
}

export default async function socketAuth(socket, next) {
  const token =
    socket.handshake.auth?.token ||
    accessTokenFromCookieHeader(socket.handshake.headers.cookie);

  if (!token) {
    next(new Error("Authentication required"));
    return;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    next(new Error("Invalid or expired access token"));
    return;
  }

  if (
    typeof decoded !== "object" ||
    !decoded.sub ||
    !["ADMIN", "INSTRUCTOR", "STUDENT"].includes(decoded.role)
  ) {
    next(new Error("Invalid access token"));
    return;
  }

  try {
    socket.user = { id: decoded.sub, role: decoded.role };
    if (decoded.role === "STUDENT") {
      const enrollments = await prisma.batchStudent.findMany({
        where: { studentId: decoded.sub, status: "ACTIVE" },
        select: { batchId: true },
      });
      for (const enrollment of enrollments) {
        await socket.join(getStudentBatchRoom(enrollment.batchId));
      }
    }
    next();
  } catch (error) {
    console.error("Could not authorize socket batch rooms:", error);
    next(new Error("Socket authorization is temporarily unavailable"));
  }
}