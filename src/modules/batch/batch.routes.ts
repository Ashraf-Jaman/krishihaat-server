import { Router } from "express";
import {
  verifyOperator,
  verifyToken,
  verifyVerifiedOperator,
} from "../../middleware/auth.middleware.js";
import {
  createBatchController,
  deleteBatchController,
  getBatchByIdController,
  getBatchOrdersController,
  getOperatorBatchesController,
  getPublicBatchesController,
  updateBatchController,
  updateBatchStatusController,
} from "./batch.controller.js";

const batchRouter = Router();

batchRouter.get("/", getPublicBatchesController);
batchRouter.get(
  "/operator/my",
  verifyToken,
  verifyOperator,
  getOperatorBatchesController
);
batchRouter.get("/:id", getBatchByIdController);

batchRouter.post(
  "/",
  verifyToken,
  verifyVerifiedOperator,
  createBatchController
);
batchRouter.patch(
  "/:id",
  verifyToken,
  verifyVerifiedOperator,
  updateBatchController
);
batchRouter.delete(
  "/:id",
  verifyToken,
  verifyOperator,
  deleteBatchController
);
batchRouter.patch(
  "/:id/status",
  verifyToken,
  verifyOperator,
  updateBatchStatusController
);
batchRouter.get(
  "/:id/orders",
  verifyToken,
  verifyOperator,
  getBatchOrdersController
);

export default batchRouter;
