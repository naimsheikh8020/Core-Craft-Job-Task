import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  getMyAttempts,
  getStudentAttempt,
  listExamAttempts,
  saveStudentAnswer,
  startExamAttempt,
  submitStudentAttempt,
} from "../../services/submission/submission.service.js";

export const mine = asyncHandler(async (req, res) => {
  const attempts = await getMyAttempts(req.user.id);
  return res.status(200).json(new ApiResponse(200, attempts, "Attempts loaded"));
});

export const listForExam = asyncHandler(async (req, res) => {
  const result = await listExamAttempts(req.params.examId, req.user, req.query);
  return res.status(200).json(
    new ApiResponse(200, result.attempts, "Submissions loaded", result.pagination)
  );
});

export const start = asyncHandler(async (req, res) => {
  const attempt = await startExamAttempt(
    req.params.examId,
    req.user,
    req.ip
  );
  return res.status(200).json(new ApiResponse(200, attempt, "Attempt restored or started"));
});

export const get = asyncHandler(async (req, res) => {
  const attempt = await getStudentAttempt(req.params.attemptId, req.user.id);
  return res.status(200).json(new ApiResponse(200, attempt, "Attempt loaded"));
});

export const saveAnswer = asyncHandler(async (req, res) => {
  const result = await saveStudentAnswer(
    req.params.attemptId,
    req.user.id,
    req.body
  );
  return res.status(200).json(new ApiResponse(200, result, "Answer synchronized"));
});

export const submit = asyncHandler(async (req, res) => {
  const result = await submitStudentAttempt(req.params.attemptId, req.user.id);
  return res.status(200).json(new ApiResponse(200, result, "Attempt submitted"));
});