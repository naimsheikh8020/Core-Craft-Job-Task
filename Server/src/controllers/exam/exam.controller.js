import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  createExam,
  getExam,
  listExams,
  setExamStatus,
  updateExam,
} from "../../services/exam/exam.service.js";
import { getExamPresence } from "../../sockets/services/presence.service.js";
import { listExamProctorEvents } from "../../sockets/services/proctoring.service.js";
import { listExamAttempts } from "../../services/submission/submission.service.js";
import { getSocketServer } from "../../sockets/socket.server.js";
import { notifyBatchExamLive } from "../../sockets/services/exam-notification.service.js";

export const list = asyncHandler(async (req, res) => {
  const result = await listExams(req.user, req.query);
  return res.status(200).json(
    new ApiResponse(200, result.exams, "Examinations loaded", result.pagination)
  );
});

export const get = asyncHandler(async (req, res) => {
  const exam = await getExam(req.params.examId, req.user);
  return res.status(200).json(new ApiResponse(200, exam, "Examination loaded"));
});

export const create = asyncHandler(async (req, res) => {
  const exam = await createExam(req.user, req.body);
  return res.status(201).json(new ApiResponse(201, exam, "Examination created"));
});

export const update = asyncHandler(async (req, res) => {
  const exam = await updateExam(req.params.examId, req.user, req.body);
  return res.status(200).json(new ApiResponse(200, exam, "Examination updated"));
});

export const setStatus = asyncHandler(async (req, res) => {
  const exam = await setExamStatus(req.params.examId, req.user, req.body.status);
  if (exam.status === "LIVE") {
    notifyBatchExamLive(getSocketServer(), exam);
  }
  return res.status(200).json(new ApiResponse(200, exam, "Examination status updated"));
});

export const monitoring = asyncHandler(async (req, res) => {
  const [presence, events, submissions] = await Promise.all([
    getExamPresence(req.params.examId, req.user),
    listExamProctorEvents(req.params.examId, req.user),
    listExamAttempts(req.params.examId, req.user, { page: 1, pageSize: 100 }),
  ]);
  return res.status(200).json(
    new ApiResponse(200, {
      presence,
      events,
      submissions: submissions.attempts,
    }, "Live monitoring data loaded")
  );
});