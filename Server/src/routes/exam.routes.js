import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";
import {
  create,
  get,
  list,
  monitoring,
  setStatus,
  update,
} from "../controllers/exam/exam.controller.js";
import {
  createExamValidator,
  examStatusValidator,
  updateExamValidator,
} from "../validators/exam.validator.js";

const router = Router();

router.use(authenticate);
router.get("/", list);
router.get("/:examId/monitoring", authorize("ADMIN", "INSTRUCTOR"), monitoring);
router.get("/:examId", get);
router.post("/", authorize("ADMIN", "INSTRUCTOR"), validate(createExamValidator), create);
router.patch("/:examId", authorize("ADMIN", "INSTRUCTOR"), validate(updateExamValidator), update);
router.post("/:examId/status", authorize("ADMIN", "INSTRUCTOR"), validate(examStatusValidator), setStatus);

export default router;