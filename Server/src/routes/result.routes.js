import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";
import {
  gradeAnswer,
  listForExam,
  meritList,
  mine,
  publish,
} from "../controllers/result/result.controller.js";
import { gradeAnswerValidator } from "../validators/submission.validator.js";

const router = Router();

router.use(authenticate);
router.get("/mine", authorize("STUDENT"), mine);
router.get("/exams/:examId", listForExam);
router.get("/exams/:examId/merit-list", meritList);
router.post(
  "/exams/:examId/publish",
  authorize("ADMIN", "INSTRUCTOR"),
  publish
);
router.patch(
  "/answers/:answerId",
  authorize("ADMIN", "INSTRUCTOR"),
  validate(gradeAnswerValidator),
  gradeAnswer
);

export default router;