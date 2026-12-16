
import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { createUserByAdmin } from "../../services/admin/admin.service.js";

export const createUser = asyncHandler(async (req, res) => {
  const user = await createUserByAdmin(req.body);

  return res.status(201).json(
    new ApiResponse(
      201,
      user,
      `${user.role} created successfully`
    )
  );
});
