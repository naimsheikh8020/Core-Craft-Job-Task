import { Router } from "express";
import authenticate from "../middlewares/authenticate.js";
import { dashboard } from "../controllers/dashboard.controller.js";

const router = Router();

router.get("/", authenticate, dashboard);

export default router;
