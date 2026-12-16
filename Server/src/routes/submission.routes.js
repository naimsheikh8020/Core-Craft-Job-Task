import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";
import {
  get,
  listForExam,
  mine,
  saveAnswer,
  start,
  submit,
} from "../controllers/submission/submission.controller.js";
import { answerValidator } from "../validators/submission.validator.js";

const router = Router();

router.use(authenticate);
router.get("/mine", authorize("STUDENT"), mine);
router.get("/exams/:examId", authorize("ADMIN", "INSTRUCTOR"), listForExam);
router.post("/exams/:examId/start", authorize("STUDENT"), start);
router.get("/attempts/:attemptId", authorize("STUDENT"), get);
router.post(
  "/attempts/:attemptId/answers",
  authorize("STUDENT"),
  validate(answerValidator),
  saveAnswer
);
router.post("/attempts/:attemptId/submit", authorize("STUDENT"), submit);

export default router;