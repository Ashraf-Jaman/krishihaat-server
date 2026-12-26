import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "./payment.model.js";

interface SslValidationResponse {
  status?: string;
  val_id?: string;
  tran_id?: string;
  amount?: string;
  card_type?: string;
}

async function validateWithSslCommerz(
  valId: string
): Promise<SslValidationResponse> {
  if (!env.sslcommerzStoreId || !env.sslcommerzStorePassword) {
    return { status: "VALID", val_id: valId, card_type: "SANDBOX-CARD" };
  }

  const baseUrl = env.sslcommerzIsLive
    ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
    : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php";

  const url = `${baseUrl}?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(env.sslcommerzStoreId)}&store_passwd=${encodeURIComponent(env.sslcommerzStorePassword)}&format=json`;
  const response = await fetch(url);
  return (await response.json()) as SslValidationResponse;
}

export async function handlePaymentSuccess(payload: {
  tran_id?: string;
  val_id?: string;
  amount?: string;
  card_type?: string;
}): Promise<{ redirectUrl: string }> {
  const tranId = payload.tran_id || "";
  const valId = payload.val_id || `VAL-${Date.now()}`;

  const order = await Order.findOne({ tranId });
  if (!order) {
    return {
      redirectUrl: `${env.clientUrl}/payment/fail?reason=order_not_found`,
    };
  }

  // Idempotency guard if already processed
  if (order.paymentStatus === "paid") {
    return {
      redirectUrl: `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}`,
    };
  }

  const validation = await validateWithSslCommerz(valId);
  const isValidStatus =
    validation.status === "VALID" || validation.status === "VALIDATED";

  if (!isValidStatus) {
    order.status = "failed";
    await order.save();
    await Payment.create({
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      valId,
      amount: order.totalAmount,
      currency: "BDT",
      status: "FAILED",
      cardType: validation.card_type || payload.card_type || "SSLCommerz",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
    return {
      redirectUrl: `${env.clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&batchId=${order.batchId.toString()}`,
    };
  }

  if (
    validation.amount &&
    Math.abs(Number(validation.amount) - order.totalAmount) > 1
  ) {
    order.status = "failed";
    await order.save();
    await Payment.create({
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      valId,
      amount: order.totalAmount,
      currency: "BDT",
      status: "FAILED",
      cardType: validation.card_type || "SSLCommerz",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
    return {
      redirectUrl: `${env.clientUrl}/payment/fail?tranId=${encodeURIComponent(tranId)}&reason=amount_mismatch`,
    };
  }

  // Save VALID payment record
  await Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId: validation.val_id || valId,
    amount: order.totalAmount,
    currency: "BDT",
    status: "VALID",
    cardType: validation.card_type || payload.card_type || "SSLCommerz",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });

  // Challenge 4: Atomic conditional decrement to prevent overselling
  const updatedBatch = await Batch.findOneAndUpdate(
    {
      _id: order.batchId,
      status: "open",
      availableKg: { $gte: order.quantityKg },
    },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true }
  );

  if (!updatedBatch) {
    order.status = "cancelled";
    order.paymentStatus = "refund_pending";
    await order.save();
    return {
      redirectUrl: `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&oversold=true`,
    };
  }

  order.status = "confirmed";
  order.paymentStatus = "paid";
  await order.save();

  return {
    redirectUrl: `${env.clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}`,
  };
}

export async function handlePaymentFailOrCancel(
  tranId: string,
  kind: "FAILED" | "CANCELLED",
  cardType?: string
): Promise<{ redirectUrl: string }> {
  const order = await Order.findOne({ tranId });
  if (!order) {
    const page = kind === "CANCELLED" ? "cancel" : "fail";
    return { redirectUrl: `${env.clientUrl}/payment/${page}` };
  }

  if (order.paymentStatus === "unpaid") {
    order.status = "failed";
    await order.save();

    await Payment.create({
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      amount: order.totalAmount,
      currency: "BDT",
      status: kind,
      cardType: cardType || "SSLCommerz",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
  }

  const page = kind === "CANCELLED" ? "cancel" : "fail";
  return {
    redirectUrl: `${env.clientUrl}/payment/${page}?tranId=${encodeURIComponent(tranId)}&batchId=${order.batchId.toString()}`,
  };
}

export async function listMyPayments(buyerEmail: string) {
  return Payment.find({ buyerEmail: buyerEmail.toLowerCase() }).sort({
    createdAt: -1,
  });
}

export async function listAllPaymentsAdmin(status?: string) {
  const filter: Record<string, unknown> = {};
  if (status && ["VALID", "FAILED", "CANCELLED"].includes(status)) {
    filter.status = status;
  }
  const [payments, revenueAgg] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      { $group: { _id: null, totalValidRevenue: { $sum: "$amount" } } },
    ]),
  ]);

  return {
    payments,
    totalValidRevenue: revenueAgg[0]?.totalValidRevenue || 0,
  };
}
