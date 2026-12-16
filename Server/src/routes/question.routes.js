import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";
import {
  create,
  listForExam,
  reorder,
  remove,
  update,
} from "../controllers/question/question.controller.js";
import {
  createQuestionValidator,
  reorderQuestionsValidator,
  updateQuestionValidator,
} from "../validators/question.validator.js";

const router = Router();

router.use(authenticate);
router.get("/exams/:examId", listForExam);
router.put(
  "/exams/:examId/order",
  authorize("ADMIN", "INSTRUCTOR"),
  validate(reorderQuestionsValidator),
  reorder
);
router.post(
  "/exams/:examId",
  authorize("ADMIN", "INSTRUCTOR"),
  validate(createQuestionValidator),
  create
);
router.patch(
  "/:questionId",
  authorize("ADMIN", "INSTRUCTOR"),
  validate(updateQuestionValidator),
  update
);
router.delete("/:questionId", authorize("ADMIN", "INSTRUCTOR"), remove);

export default router;