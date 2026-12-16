import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  createQuestion,
  deleteQuestion,
  listExamQuestions,
  reorderExamQuestions,
  updateQuestion,
} from "../../services/question/question.service.js";

export const listForExam = asyncHandler(async (req, res) => {
  const questions = await listExamQuestions(req.params.examId, req.user);
  return res.status(200).json(new ApiResponse(200, questions, "Questions loaded"));
});

export const create = asyncHandler(async (req, res) => {
  const question = await createQuestion(req.params.examId, req.user, req.body);
  return res.status(201).json(new ApiResponse(201, question, "Question created"));
});

export const update = asyncHandler(async (req, res) => {
  const question = await updateQuestion(req.params.questionId, req.user, req.body);
  return res.status(200).json(new ApiResponse(200, question, "Question updated"));
});

export const remove = asyncHandler(async (req, res) => {
  await deleteQuestion(req.params.questionId, req.user);
  return res.status(200).json(new ApiResponse(200, null, "Question deleted"));
});

export const reorder = asyncHandler(async (req, res) => {
  const questions = await reorderExamQuestions(
    req.params.examId,
    req.user,
    req.body.questionIds
  );
  return res.status(200).json(new ApiResponse(200, questions, "Questions reordered"));
});