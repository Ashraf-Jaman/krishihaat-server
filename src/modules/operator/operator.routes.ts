import { Router } from "express";
import { verifyOperator, verifyToken } from "../../middleware/auth.middleware.js";
import { getOperatorStatsController } from "../batch/batch.controller.js";

const operatorRouter = Router();

operatorRouter.get(
  "/stats",
  verifyToken,
  verifyOperator,
  getOperatorStatsController
);

export default operatorRouter;
