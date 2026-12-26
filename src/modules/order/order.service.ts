import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { Payment } from "../payment/payment.model.js";
import type { IUser } from "../user/user.model.js";
import { Order, type IOrder } from "./order.model.js";

export async function createPreOrderAndInitPayment(
  buyer: IUser,
  input: {
    batchId: string;
    quantityKg: number;
    buyerPhone: string;
    deliveryDistrict: string;
    deliveryAddress: string;
  }
): Promise<{ order: IOrder; gatewayUrl: string }> {
  const batch = await Batch.findById(input.batchId);
  if (!batch) {
    throw new Error("Harvest batch not found.");
  }

  if (batch.status !== "open") {
    throw new Error("This batch is no longer open for pre-orders.");
  }

  if (new Date(batch.harvestDate) <= new Date()) {
    throw new Error("Harvest date has already passed for this batch.");
  }

  const quantityKg = Number(input.quantityKg);
  if (!Number.isInteger(quantityKg) || quantityKg <= 0) {
    throw new Error("Quantity must be a positive whole number.");
  }

  if (quantityKg < batch.minOrderKg) {
    throw new Error(`Minimum order is ${batch.minOrderKg} kg.`);
  }

  if (quantityKg > batch.availableKg) {
    throw new Error(`Only ${batch.availableKg} kg is available in this batch.`);
  }

  if (!input.buyerPhone?.trim() || !input.deliveryAddress?.trim() || !input.deliveryDistrict?.trim()) {
    throw new Error("Phone, delivery district, and delivery address are required.");
  }

  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;
  const tranId = `KH-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: input.buyerPhone.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
    deliveryDistrict: input.deliveryDistrict.trim(),
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
    tranId,
  });

  const gatewayUrl = await initSslCommerzSession(order);
  return { order, gatewayUrl };
}

async function initSslCommerzSession(order: IOrder): Promise<string> {
  if (!env.sslcommerzStoreId || !env.sslcommerzStorePassword) {
    return `${env.serverUrl}/api/payments/sandbox-gateway?tranId=${encodeURIComponent(order.tranId)}`;
  }

  const initUrl = env.sslcommerzIsLive
    ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
    : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";

  const params = new URLSearchParams({
    store_id: env.sslcommerzStoreId,
    store_passwd: env.sslcommerzStorePassword,
    total_amount: String(order.totalAmount),
    currency: "BDT",
    tran_id: order.tranId,
    success_url: `${env.serverUrl}/api/payments/success`,
    fail_url: `${env.serverUrl}/api/payments/fail`,
    cancel_url: `${env.serverUrl}/api/payments/cancel`,
    ipn_url: `${env.serverUrl}/api/payments/ipn`,
    shipping_method: "Courier",
    product_name: order.batchTitle,
    product_category: order.cropName,
    product_profile: "physical-goods",
    cus_name: order.buyerName,
    cus_email: order.buyerEmail,
    cus_add1: order.deliveryAddress,
    cus_city: order.deliveryDistrict,
    cus_country: "Bangladesh",
    cus_phone: order.buyerPhone,
    ship_name: order.buyerName,
    ship_add1: order.deliveryAddress,
    ship_city: order.deliveryDistrict,
    ship_country: "Bangladesh",
    ship_postcode: "1000",
  });

  const response = await fetch(initUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const data = (await response.json()) as {
    status?: string;
    GatewayPageURL?: string;
    failedreason?: string;
  };

  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw new Error(data.failedreason || "Failed to initialize SSLCommerz payment.");
  }

  return data.GatewayPageURL;
}

export async function listMyOrders(
  buyerEmail: string,
  status?: string
): Promise<IOrder[]> {
  const filter: Record<string, unknown> = {
    buyerEmail: buyerEmail.toLowerCase(),
  };
  if (
    status &&
    ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"].includes(status)
  ) {
    filter.status = status;
  }
  return Order.find(filter).sort({ createdAt: -1 });
}

export async function getOrderByTranId(
  buyerEmail: string,
  tranId: string
): Promise<IOrder | null> {
  return Order.findOne({
    tranId,
    buyerEmail: buyerEmail.toLowerCase(),
  });
}

export async function getUserStats(buyerEmail: string) {
  const email = buyerEmail.toLowerCase();
  const [orderAgg, paymentAgg] = await Promise.all([
    Order.aggregate([
      { $match: { buyerEmail: email } },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          activeOrders: {
            $sum: {
              $cond: [{ $in: ["$status", ["confirmed", "dispatched"]] }, 1, 0],
            },
          },
          totalKgPurchased: {
            $sum: {
              $cond: [
                { $in: ["$status", ["confirmed", "dispatched", "delivered"]] },
                "$quantityKg",
                0,
              ],
            },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { buyerEmail: email, status: "VALID" } },
      { $group: { _id: null, totalSpent: { $sum: "$amount" } } },
    ]),
  ]);

  return {
    totalOrders: orderAgg[0]?.totalOrders || 0,
    activeOrders: orderAgg[0]?.activeOrders || 0,
    totalKgPurchased: orderAgg[0]?.totalKgPurchased || 0,
    totalSpent: paymentAgg[0]?.totalSpent || 0,
  };
}
