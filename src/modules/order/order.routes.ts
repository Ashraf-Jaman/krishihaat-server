import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.middleware.js";
import {
  createOrderController,
  getMyOrdersController,
  getOrderByTranIdController,
  getUserStatsController,
} from "./order.controller.js";

const orderRouter = Router();

orderRouter.post("/", verifyToken, verifyUser, createOrderController);
orderRouter.get("/my", verifyToken, verifyUser, getMyOrdersController);
orderRouter.get("/stats", verifyToken, verifyUser, getUserStatsController);
orderRouter.get(
  "/by-tran/:tranId",
  verifyToken,
  verifyUser,
  getOrderByTranIdController
);

export default orderRouter;
