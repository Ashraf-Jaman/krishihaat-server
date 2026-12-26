import { Router } from "express";
import { verifyToken, verifyUser } from "../../middleware/auth.middleware.js";
import {
  getMyPaymentsController,
  paymentCancelController,
  paymentFailController,
  paymentIpnController,
  paymentSuccessController,
  sandboxGatewayController,
} from "./payment.controller.js";

const paymentRouter = Router();

paymentRouter.get("/my", verifyToken, verifyUser, getMyPaymentsController);
paymentRouter.get("/sandbox-gateway", sandboxGatewayController);

paymentRouter.post("/success", paymentSuccessController);
paymentRouter.get("/success", paymentSuccessController);

paymentRouter.post("/fail", paymentFailController);
paymentRouter.get("/fail", paymentFailController);

paymentRouter.post("/cancel", paymentCancelController);
paymentRouter.get("/cancel", paymentCancelController);

paymentRouter.post("/ipn", paymentIpnController);

export default paymentRouter;
