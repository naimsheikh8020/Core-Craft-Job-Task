
import { Router } from "express";

import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";

import { createUser } from "../controllers/admin/admin.controller.js";
import { createUserValidator } from "../validators/admin.validator.js";

const router = Router();

router.use(authenticate);
router.use(authorize("ADMIN"));

router.post(
  "/users",
  validate(createUserValidator),
  createUser
);

export default router;
