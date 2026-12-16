import { Server } from "socket.io";
import env from "../config/env.js";
import socketAuth from "./socket.auth.js";
import { registerExamHandlers } from "./handlers/exam.handler.js";
import { registerPresenceHandlers } from "./handlers/presence.handler.js";
import { registerSubmissionHandlers } from "./handlers/submission.handler.js";

let io;

export function initializeSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });
  io.use(socketAuth);
  io.on("connection", (socket) => {
    registerExamHandlers(io, socket);
    registerPresenceHandlers(io, socket);
    registerSubmissionHandlers(io, socket);
  });
  return io;
}

export function getSocketServer() {
  if (!io) throw new Error("Socket.IO server has not been initialized");
  return io;
}