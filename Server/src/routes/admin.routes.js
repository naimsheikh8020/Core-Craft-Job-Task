
import { Router } from "express";

import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";

import {
  changeUserStatus,
  createUser,
  dashboard,
  getUsers,
} from "../controllers/admin/admin.controller.js";
import {
  createUserValidator,
  updateUserStatusValidator,
} from "../validators/admin.validator.js";

const router = Router();

router.use(authenticate);
router.use(authorize("ADMIN"));

router.get("/dashboard", dashboard);
router.get("/users", getUsers);
router.post(
  "/users",
  validate(createUserValidator),
  createUser
);
router.patch(
  "/users/:userId/status",
  validate(updateUserStatusValidator),
  changeUserStatus
);

export default router;
