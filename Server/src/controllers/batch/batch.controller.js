import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  assignBatchInstructors,
  assignBatchStudents,
  createBatch,
  deleteBatch,
  getBatch,
  listBatches,
  updateBatch,
} from "../../services/batch/batch.service.js";

export const list = asyncHandler(async (req, res) => {
  const result = await listBatches(req.user, req.query);
  return res.status(200).json(
    new ApiResponse(200, result.batches, "Batches loaded", result.pagination)
  );
});

export const get = asyncHandler(async (req, res) => {
  const batch = await getBatch(req.params.batchId, req.user);
  return res.status(200).json(new ApiResponse(200, batch, "Batch loaded"));
});

export const create = asyncHandler(async (req, res) => {
  const batch = await createBatch(req.user.id, req.body);
  return res.status(201).json(new ApiResponse(201, batch, "Batch created"));
});

export const update = asyncHandler(async (req, res) => {
  const batch = await updateBatch(req.params.batchId, req.body);
  return res.status(200).json(new ApiResponse(200, batch, "Batch updated"));
});

export const remove = asyncHandler(async (req, res) => {
  await deleteBatch(req.params.batchId);
  return res.status(200).json(new ApiResponse(200, null, "Batch deleted"));
});

export const assignInstructors = asyncHandler(async (req, res) => {
  const batch = await assignBatchInstructors(
    req.params.batchId,
    req.body.userIds,
    req.user
  );
  return res.status(200).json(new ApiResponse(200, batch, "Instructors assigned"));
});

export const assignStudents = asyncHandler(async (req, res) => {
  const batch = await assignBatchStudents(
    req.params.batchId,
    req.body.userIds,
    req.user
  );
  return res.status(200).json(new ApiResponse(200, batch, "Students assigned"));
});