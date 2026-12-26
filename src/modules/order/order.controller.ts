import type { Response } from "express";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import {
  createPreOrderAndInitPayment,
  getOrderByTranId,
  getUserStats,
  listMyOrders,
} from "./order.service.js";

export async function createOrderController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }

    const { order, gatewayUrl } = await createPreOrderAndInitPayment(
      req.dbUser,
      req.body || {}
    );

    res.status(201).json({
      success: true,
      message: "Pre-order created. Redirecting to payment gateway.",
      order,
      gatewayUrl,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : "Failed to create order.",
    });
  }
}

export async function getMyOrdersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const status =
    typeof req.query.status === "string" ? req.query.status : undefined;
  const orders = await listMyOrders(req.dbUser.email, status);
  res.status(200).json({ success: true, orders });
}

export async function getOrderByTranIdController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const tranId = String(req.params.tranId || "");
  const order = await getOrderByTranId(req.dbUser.email, tranId);
  if (!order) {
    res.status(404).json({ success: false, message: "Order not found." });
    return;
  }

  res.status(200).json({ success: true, order });
}

export async function getUserStatsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const stats = await getUserStats(req.dbUser.email);
  res.status(200).json({ success: true, stats });
}
