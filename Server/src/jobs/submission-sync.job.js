import prisma from "../config/database.js";
import {
  finalizeAttempt,
  flushPendingAnswers,
} from "../services/submission/submission.service.js";
import { autoPublishMcqResults } from "../services/result/result.service.js";
import { getInstructorRoom } from "../sockets/services/presence.service.js";
import {
  getStudentBatchRoom,
  notifyBatchExamLive,
} from "../sockets/services/exam-notification.service.js";

let timer;
let running = false;

async function syncTick(io) {
  if (running) return;
  running = true;

  try {
    await flushPendingAnswers();
    const now = new Date();
    const liveExams = await prisma.exam.findMany({
      where: { status: "LIVE" },
      select: { id: true, startTime: true, endTime: true, durationSeconds: true },
    });
    for (const exam of liveExams) {
      const durationEnd = new Date(
        exam.startTime.getTime() + exam.durationSeconds * 1000
      );
      if (exam.endTime > durationEnd) {
        await prisma.exam.updateMany({
          where: { id: exam.id, status: "LIVE", endTime: { gt: durationEnd } },
          data: { endTime: durationEnd },
        });
        await prisma.examAttempt.updateMany({
          where: {
            examId: exam.id,
            status: "IN_PROGRESS",
            expiresAt: { gt: durationEnd },
          },
          data: { expiresAt: durationEnd },
        });
      }
    }

    const expiredAttempts = await prisma.examAttempt.findMany({
      where: {
        status: "IN_PROGRESS",
        expiresAt: { lte: now },
      },
      take: 100,
      orderBy: { expiresAt: "asc" },
      select: { id: true, examId: true, studentId: true },
    });

    for (const attempt of expiredAttempts) {
      try {
        const finalized = await finalizeAttempt(attempt.id, { auto: true });
        if (finalized && ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(finalized.status)) {
          io.to(`attempt:${attempt.id}`).emit("cc:submission_update", {
            attemptId: attempt.id,
            status: finalized.status,
          });
          io.to(getInstructorRoom(attempt.examId)).emit("cc:submission_update", {
            attemptId: attempt.id,
            studentId: attempt.studentId,
            status: finalized.status,
          });
        }
      } catch (error) {
        console.error(`Automatic submission failed for attempt ${attempt.id}:`, error);
      }
    }

    const startingExams = await prisma.exam.findMany({
      where: {
        status: "SCHEDULED",
        startTime: { lte: now },
        endTime: { gt: now },
      },
      include: { batch: { select: { id: true, name: true, code: true } } },
    });
    for (const exam of startingExams) {
      const endTime = new Date(
        exam.startTime.getTime() + exam.durationSeconds * 1000
      );
      if (endTime <= now) {
        const completed = await prisma.exam.updateMany({
          where: { id: exam.id, status: "SCHEDULED" },
          data: { status: "COMPLETED", endedAt: endTime },
        });
        if (completed.count === 1) {
          io.to(getInstructorRoom(exam.id)).emit("cc:exam_completed", {
            examId: exam.id,
            title: exam.title,
            status: "COMPLETED",
            endTime,
            endedAt: endTime,
          });
        }
        continue;
      }

      const started = await prisma.exam.updateMany({
        where: { id: exam.id, status: "SCHEDULED" },
        data: { status: "LIVE", endTime },
      });
      if (started.count === 1) {
        notifyBatchExamLive(io, { ...exam, status: "LIVE", endTime });
      }
    }
    const examsToComplete = await prisma.exam.findMany({
      where: {
        status: { in: ["SCHEDULED", "LIVE"] },
        endTime: { lte: now },
        endedAt: null,
        attempts: { none: { status: "IN_PROGRESS" } },
      },
      select: { id: true, title: true, status: true, endTime: true },
    });
    for (const exam of examsToComplete) {
      const completed = await prisma.exam.updateMany({
        where: {
          id: exam.id,
          status: exam.status,
          endedAt: null,
          endTime: { lte: now },
          attempts: { none: { status: "IN_PROGRESS" } },
        },
        data: { status: "COMPLETED", endedAt: now },
      });
      if (completed.count === 1) {
        io.to(getInstructorRoom(exam.id)).emit("cc:exam_completed", {
          examId: exam.id,
          title: exam.title,
          status: "COMPLETED",
          endTime: exam.endTime,
          endedAt: now,
        });
      }
    }

    const releasedResults = await autoPublishMcqResults();
    for (const result of releasedResults) {
      io.to(getStudentBatchRoom(result.batchId)).emit("cc:results_published", {
        examId: result.id,
        title: result.title,
      });
    }
  } catch (error) {
    console.error("Submission synchronization job failed:", error);
  } finally {
    running = false;
  }
}

export function startSubmissionSyncJob(io) {
  if (timer) return;
  timer = setInterval(() => {
    void syncTick(io);
  }, 2000);
  timer.unref();
  void syncTick(io);
}

export function stopSubmissionSyncJob() {
  if (timer) clearInterval(timer);
  timer = undefined;
}