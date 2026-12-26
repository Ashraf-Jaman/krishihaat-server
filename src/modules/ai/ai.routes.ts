import { Router } from "express";
import {
  verifyToken,
  verifyUser,
  verifyVerifiedOperator,
} from "../../middleware/auth.middleware.js";
import {
  describeBatchController,
  harvestAssistantController,
} from "./ai.controller.js";

const aiRouter = Router();

aiRouter.post("/assistant", verifyToken, verifyUser, harvestAssistantController);
aiRouter.post(
  "/describe-batch",
  verifyToken,
  verifyVerifiedOperator,
  describeBatchController
);

export default aiRouter;
