import type { Request, Response } from "express";
import { listAllPaymentsAdmin } from "../payment/payment.service.js";
import { getAdminStats } from "./admin.service.js";

export async function getAdminStatsController(
  _req: Request,
  res: Response
): Promise<void> {
  const stats = await getAdminStats();
  res.status(200).json({ success: true, stats });
}

export async function getAdminPaymentsController(
  req: Request,
  res: Response
): Promise<void> {
  const status =
    typeof req.query.status === "string" ? req.query.status : undefined;
  const result = await listAllPaymentsAdmin(status);
  res.status(200).json({ success: true, ...result });
}
