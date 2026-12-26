import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.middleware.js";
import { adminListBatchesController } from "../batch/batch.controller.js";
import {
  adminListUsersController,
  adminUpdateUserRoleController,
  adminVerifyOperatorController,
} from "../user/user.controller.js";
import {
  getAdminPaymentsController,
  getAdminStatsController,
} from "./admin.controller.js";

const adminRouter = Router();

adminRouter.use(verifyToken, verifyAdmin);

adminRouter.get("/stats", getAdminStatsController);
adminRouter.get("/users", adminListUsersController);
adminRouter.patch("/users/:id/verify", adminVerifyOperatorController);
adminRouter.patch("/users/:id/role", adminUpdateUserRoleController);
adminRouter.get("/batches", adminListBatchesController);
adminRouter.get("/payments", getAdminPaymentsController);

export default adminRouter;
