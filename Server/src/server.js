
import { createServer } from "node:http";
import app from "./app.js";
import env from "./config/env.js";
import prisma from "./config/database.js";
import { closeRedis, connectRedis } from "./config/redis.js";
import {
  startSubmissionSyncJob,
  stopSubmissionSyncJob,
} from "./jobs/submission-sync.job.js";
import { initializeSocketServer } from "./sockets/socket.server.js";

let server;

async function startServer() {
  try {
    await prisma.$connect();
    console.log("PostgreSQL connected successfully.");

    await connectRedis();
    server = createServer(app);
    const io = initializeSocketServer(server);
    startSubmissionSyncJob(io);

    server.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
      console.log(`Health: http://localhost:${env.PORT}/api/health`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);

  stopSubmissionSyncJob();
  if (server) {
    server.close(async () => {
      await closeRedis();
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await closeRedis();
    await prisma.$disconnect();
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
