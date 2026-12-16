import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  evaluateWrittenAnswer,
  getMeritList,
  getMyPublishedResults,
  listExamResults,
  publishResults,
} from "../../services/result/result.service.js";

export const mine = asyncHandler(async (req, res) => {
  const results = await getMyPublishedResults(req.user.id);
  return res.status(200).json(new ApiResponse(200, results, "Results loaded"));
});

export const listForExam = asyncHandler(async (req, res) => {
  const results = await listExamResults(req.params.examId, req.user);
  return res.status(200).json(new ApiResponse(200, results, "Results loaded"));
});

export const gradeAnswer = asyncHandler(async (req, res) => {
  const result = await evaluateWrittenAnswer(
    req.params.answerId,
    req.user,
    req.body.awardedMarks
  );
  return res.status(200).json(new ApiResponse(200, result, "Answer evaluated"));
});

export const publish = asyncHandler(async (req, res) => {
  const result = await publishResults(req.params.examId, req.user);
  return res.status(200).json(new ApiResponse(200, result, "Results published"));
});

export const meritList = asyncHandler(async (req, res) => {
  const result = await getMeritList(req.params.examId, req.user);
  return res.status(200).json(new ApiResponse(200, result, "Merit list loaded"));
});