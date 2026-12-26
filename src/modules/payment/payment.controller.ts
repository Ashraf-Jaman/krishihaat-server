import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { Order } from "../order/order.model.js";
import {
  handlePaymentFailOrCancel,
  handlePaymentSuccess,
  listMyPayments,
} from "./payment.service.js";

export async function paymentSuccessController(
  req: Request,
  res: Response
): Promise<void> {
  const payload = { ...req.query, ...req.body } as {
    tran_id?: string;
    val_id?: string;
    amount?: string;
    card_type?: string;
  };
  const { redirectUrl } = await handlePaymentSuccess(payload);
  res.redirect(302, redirectUrl);
}

export async function paymentFailController(
  req: Request,
  res: Response
): Promise<void> {
  const tranId = String(req.body?.tran_id || req.query?.tran_id || "");
  const cardType = String(req.body?.card_type || "");
  const { redirectUrl } = await handlePaymentFailOrCancel(
    tranId,
    "FAILED",
    cardType
  );
  res.redirect(302, redirectUrl);
}

export async function paymentCancelController(
  req: Request,
  res: Response
): Promise<void> {
  const tranId = String(req.body?.tran_id || req.query?.tran_id || "");
  const cardType = String(req.body?.card_type || "");
  const { redirectUrl } = await handlePaymentFailOrCancel(
    tranId,
    "CANCELLED",
    cardType
  );
  res.redirect(302, redirectUrl);
}

export async function paymentIpnController(
  _req: Request,
  res: Response
): Promise<void> {
  res.status(200).json({ received: true });
}

export async function getMyPaymentsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const payments = await listMyPayments(req.dbUser.email);
  res.status(200).json({ success: true, payments });
}

/**
 * Built-in sandbox gateway page used when SSLCOMMERZ_STORE_ID is not configured
 * in local development, simulating the SSLCommerz POST callback flow.
 */
export async function sandboxGatewayController(
  req: Request,
  res: Response
): Promise<void> {
  const tranId = String(req.query.tranId || "");
  const order = await Order.findOne({ tranId });
  if (!order) {
    res.status(404).send("Order not found.");
    return;
  }

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>SSLCommerz Sandbox — KrishiHaat</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #f3f7f4; color: #16261a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #fff; border: 1px solid #d7e3da; border-radius: 16px; max-width: 440px; width: 92%; padding: 28px; box-shadow: 0 12px 30px rgba(0,0,0,0.06); }
    .badge { display: inline-block; background: #e6f4ea; color: #166534; font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 999px; }
    h1 { font-size: 20px; margin: 12px 0 6px; }
    p { font-size: 14px; color: #4b5e50; margin: 0 0 16px; }
    .box { background: #f8faf8; border: 1px solid #e2ece4; border-radius: 10px; padding: 14px; font-size: 14px; margin-bottom: 18px; }
    .row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    button { border: 0; border-radius: 10px; padding: 12px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .btn-success { background: #15803d; color: #fff; }
    .btn-fail { background: #fee2e2; color: #991b1b; }
    .btn-cancel { background: #f3f4f6; color: #374151; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">SSLCommerz Sandbox Mode</span>
    <h1>Complete Pre-Order Payment</h1>
    <p>Transaction ID: <strong>${order.tranId}</strong></p>
    <div class="box">
      <div class="row"><span>Batch</span><strong>${order.batchTitle}</strong></div>
      <div class="row"><span>Quantity</span><strong>${order.quantityKg} kg</strong></div>
      <div class="row"><span>Total Amount</span><strong>BDT ${order.totalAmount}</strong></div>
    </div>
    <div class="actions">
      <form method="POST" action="/api/payments/success">
        <input type="hidden" name="tran_id" value="${order.tranId}" />
        <input type="hidden" name="val_id" value="SBX-${Date.now()}" />
        <input type="hidden" name="amount" value="${order.totalAmount}" />
        <input type="hidden" name="card_type" value="bKash-Sandbox" />
        <button class="btn-success" type="submit" style="width:100%">Simulate Valid Payment (bKash / Card)</button>
      </form>
      <form method="POST" action="/api/payments/fail">
        <input type="hidden" name="tran_id" value="${order.tranId}" />
        <input type="hidden" name="card_type" value="VISA-Sandbox" />
        <button class="btn-fail" type="submit" style="width:100%">Simulate Failed Payment</button>
      </form>
      <form method="POST" action="/api/payments/cancel">
        <input type="hidden" name="tran_id" value="${order.tranId}" />
        <button class="btn-cancel" type="submit" style="width:100%">Cancel Payment</button>
      </form>
    </div>
  </div>
</body>
</html>`;

  res.status(200).setHeader("Content-Type", "text/html").send(html);
}
