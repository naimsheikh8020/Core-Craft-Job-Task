
import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import {
  createUserByAdmin,
  getAdminDashboard,
  listUsers,
  updateUserStatus,
} from "../../services/admin/admin.service.js";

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

export const dashboard = asyncHandler(async (req, res) => {
  const data = await getAdminDashboard();
  return res.status(200).json(new ApiResponse(200, data, "Dashboard loaded"));
});

export const getUsers = asyncHandler(async (req, res) => {
  const result = await listUsers(req.query);
  return res.status(200).json(
    new ApiResponse(200, result.users, "Users loaded", result.pagination)
  );
});

export const changeUserStatus = asyncHandler(async (req, res) => {
  const user = await updateUserStatus(
    req.params.userId,
    req.user.id,
    req.body.isActive
  );
  return res.status(200).json(
    new ApiResponse(200, user, "User status updated")
  );
});
