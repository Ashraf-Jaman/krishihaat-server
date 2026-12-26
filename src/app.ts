import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { env } from "./config/env.js";
import adminRouter from "./modules/admin/admin.routes.js";
import aiRouter from "./modules/ai/ai.routes.js";
import batchRouter from "./modules/batch/batch.routes.js";
import cropRouter from "./modules/crop/crop.routes.js";
import operatorRouter from "./modules/operator/operator.routes.js";
import orderRouter from "./modules/order/order.routes.js";
import paymentRouter from "./modules/payment/payment.routes.js";
import userRouter from "./modules/user/user.routes.js";

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    service: "krishihaat-server",
  });
});

app.use("/api/users", userRouter);
app.use("/api/crops", cropRouter);
app.use("/api/batches", batchRouter);
app.use("/api/orders", orderRouter);
app.use("/api/payments", paymentRouter);
app.use("/api/ai", aiRouter);
app.use("/api/operator", operatorRouter);
app.use("/api/admin", adminRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({
        success: false,
        message: "Invalid JSON payload.",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : "Internal server error.",
    });
  }
);

export default app;
