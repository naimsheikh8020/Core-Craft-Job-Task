import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import authorize from "../middlewares/authorize.js";
import validate from "../middlewares/validate.middleware.js";
import {
  assignInstructors,
  assignStudents,
  create,
  get,
  list,
  remove,
  update,
} from "../controllers/batch/batch.controller.js";
import {
  assignUsersValidator,
  batchUpdateValidator,
  batchValidator,
} from "../validators/admin.validator.js";

const router = Router();

router.use(authenticate);
router.get("/", list);
router.get("/:batchId", get);
router.post("/", authorize("ADMIN"), validate(batchValidator), create);
router.patch("/:batchId", authorize("ADMIN"), validate(batchUpdateValidator), update);
router.delete("/:batchId", authorize("ADMIN"), remove);
router.put("/:batchId/instructors", authorize("ADMIN"), validate(assignUsersValidator), assignInstructors);
router.put("/:batchId/students", authorize("ADMIN"), validate(assignUsersValidator), assignStudents);

export default router;