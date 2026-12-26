import mongoose from "mongoose";
import { Crop } from "../crop/crop.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";
import type { IUser } from "../user/user.model.js";
import { Batch, type BatchStatus, type IBatch } from "./batch.model.js";

export interface BatchQueryOptions {
  search?: string;
  category?: string;
  district?: string;
  sort?: string;
  page?: number;
  limit?: number;
  homeOnly?: boolean;
}

export async function listPublicBatches(options: BatchQueryOptions) {
  const query: Record<string, unknown> = { status: "open" };

  if (options.homeOnly) {
    query.availableKg = { $gt: 0 };
    const batches = await Batch.find(query).sort({ createdAt: -1 }).limit(6);
    return {
      batches,
      total: batches.length,
      page: 1,
      totalPages: 1,
    };
  }

  if (options.search && options.search.trim()) {
    const regex = new RegExp(options.search.trim(), "i");
    query.$or = [{ title: regex }, { cropName: regex }, { farmName: regex }];
  }

  if (options.category && options.category !== "All") {
    query.category = options.category;
  }

  if (options.district && options.district !== "All") {
    query.district = options.district;
  }

  let sortBy: Record<string, 1 | -1> = { createdAt: -1 };
  if (options.sort === "price-asc") {
    sortBy = { pricePerKg: 1 };
  } else if (options.sort === "price-desc") {
    sortBy = { pricePerKg: -1 };
  } else if (options.sort === "harvest-asc") {
    sortBy = { harvestDate: 1 };
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Math.min(50, Number(options.limit) || 9));

  const [batches, total] = await Promise.all([
    Batch.find(query)
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(limit),
    Batch.countDocuments(query),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getBatchById(id: string): Promise<IBatch | null> {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return Batch.findById(id);
}

export async function createBatch(
  operator: IUser,
  input: {
    cropId: string;
    title: string;
    description: string;
    image: string;
    district: string;
    harvestDate: string;
    totalKg: number;
    pricePerKg: number;
    minOrderKg: number;
    deliveryCharge: number;
  }
): Promise<IBatch> {
  const crop = await Crop.findById(input.cropId);
  if (!crop) {
    throw new Error("Selected crop does not exist.");
  }
  if (!crop.isActive) {
    throw new Error("Selected crop is inactive and cannot be used.");
  }

  const harvestDate = new Date(input.harvestDate);
  if (Number.isNaN(harvestDate.getTime()) || harvestDate <= new Date()) {
    throw new Error("Harvest date must be a valid future date.");
  }

  const totalKg = Number(input.totalKg);
  const pricePerKg = Number(input.pricePerKg);
  const minOrderKg = Number(input.minOrderKg);
  const deliveryCharge = Number(input.deliveryCharge);

  if (
    !Number.isFinite(totalKg) ||
    totalKg <= 0 ||
    !Number.isFinite(pricePerKg) ||
    pricePerKg <= 0 ||
    !Number.isFinite(minOrderKg) ||
    minOrderKg <= 0 ||
    !Number.isFinite(deliveryCharge) ||
    deliveryCharge < 0
  ) {
    throw new Error("Kg, price, min order, and delivery charge must be valid positive numbers.");
  }

  if (minOrderKg > totalKg) {
    throw new Error("Minimum order kg cannot exceed total kg.");
  }

  return Batch.create({
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    title: input.title.trim(),
    description: input.description.trim(),
    image: input.image.trim() || crop.image,
    district: input.district.trim(),
    harvestDate,
    totalKg,
    availableKg: totalKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status: "open",
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName || `${operator.name}'s Farm`,
  });
}

export async function updateBatch(
  operatorEmail: string,
  batchId: string,
  input: Partial<{
    title: string;
    description: string;
    image: string;
    district: string;
    harvestDate: string;
    totalKg: number;
    pricePerKg: number;
    minOrderKg: number;
    deliveryCharge: number;
  }>
): Promise<IBatch> {
  const batch = await Batch.findById(batchId);
  if (!batch) throw new Error("Batch not found.");
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new Error("Forbidden: You do not own this batch.");
  }
  if (batch.status !== "open") {
    throw new Error("Only open batches can be edited.");
  }

  const soldKg = batch.totalKg - batch.availableKg;

  if (input.totalKg !== undefined) {
    const newTotalKg = Number(input.totalKg);
    if (!Number.isFinite(newTotalKg) || newTotalKg < soldKg) {
      throw new Error(
        `Total kg cannot be lower than already sold kg (${soldKg} kg).`
      );
    }
    batch.totalKg = newTotalKg;
    batch.availableKg = newTotalKg - soldKg;
  }

  if (input.title !== undefined && input.title.trim()) {
    batch.title = input.title.trim();
  }
  if (input.description !== undefined && input.description.trim()) {
    batch.description = input.description.trim();
  }
  if (input.image !== undefined && input.image.trim()) {
    batch.image = input.image.trim();
  }
  if (input.district !== undefined && input.district.trim()) {
    batch.district = input.district.trim();
  }
  if (input.harvestDate !== undefined) {
    const hd = new Date(input.harvestDate);
    if (Number.isNaN(hd.getTime())) {
      throw new Error("Invalid harvest date.");
    }
    batch.harvestDate = hd;
  }
  if (input.pricePerKg !== undefined) {
    const p = Number(input.pricePerKg);
    if (!Number.isFinite(p) || p <= 0) throw new Error("Invalid price per kg.");
    batch.pricePerKg = p;
  }
  if (input.minOrderKg !== undefined) {
    const m = Number(input.minOrderKg);
    if (!Number.isFinite(m) || m <= 0) throw new Error("Invalid min order kg.");
    batch.minOrderKg = m;
  }
  if (input.deliveryCharge !== undefined) {
    const d = Number(input.deliveryCharge);
    if (!Number.isFinite(d) || d < 0) throw new Error("Invalid delivery charge.");
    batch.deliveryCharge = d;
  }

  await batch.save();
  return batch;
}

export async function deleteBatch(
  operatorEmail: string,
  batchId: string
): Promise<void> {
  const batch = await Batch.findById(batchId);
  if (!batch) throw new Error("Batch not found.");
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new Error("Forbidden: You do not own this batch.");
  }

  const hasActiveOrders = await Order.exists({
    batchId: batch._id,
    status: { $in: ["confirmed", "dispatched", "delivered"] },
  });
  if (hasActiveOrders) {
    throw new Error(
      "Cannot delete batch because it already has confirmed orders."
    );
  }

  await Batch.findByIdAndDelete(batch._id);
}

export async function updateBatchStatus(
  operatorEmail: string,
  batchId: string,
  nextStatus: BatchStatus
): Promise<IBatch> {
  const batch = await Batch.findById(batchId);
  if (!batch) throw new Error("Batch not found.");
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new Error("Forbidden: You do not own this batch.");
  }

  const current = batch.status;

  if (current === "open" && nextStatus === "dispatched") {
    batch.status = "dispatched";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "dispatched" } }
    );
    return batch;
  }

  if (current === "open" && nextStatus === "cancelled") {
    batch.status = "cancelled";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } }
    );
    return batch;
  }

  if (current === "dispatched" && nextStatus === "delivered") {
    batch.status = "delivered";
    await batch.save();
    await Order.updateMany(
      { batchId: batch._id, status: "dispatched" },
      { $set: { status: "delivered" } }
    );
    return batch;
  }

  throw new Error(
    `Invalid status transition from '${current}' to '${nextStatus}'.`
  );
}

export async function listOperatorBatches(
  operatorEmail: string
): Promise<IBatch[]> {
  return Batch.find({ operatorEmail: operatorEmail.toLowerCase() }).sort({
    createdAt: -1,
  });
}

export async function getBatchOrdersForOperator(
  operatorEmail: string,
  batchId: string
) {
  const batch = await Batch.findById(batchId);
  if (!batch) throw new Error("Batch not found.");
  if (batch.operatorEmail !== operatorEmail.toLowerCase()) {
    throw new Error("Forbidden: You do not own this batch.");
  }

  const orders = await Order.find({ batchId: batch._id }).sort({
    createdAt: -1,
  });

  const validOrders = orders.filter((o) =>
    ["confirmed", "dispatched", "delivered"].includes(o.status)
  );
  const totalKgSold = validOrders.reduce((sum, o) => sum + o.quantityKg, 0);
  const revenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  return {
    batch,
    orders,
    summary: {
      totalOrders: orders.length,
      confirmedOrders: validOrders.length,
      totalKgSold,
      kgLeft: batch.availableKg,
      revenue,
    },
  };
}

export async function getOperatorStats(operatorEmail: string) {
  const email = operatorEmail.toLowerCase();

  const [batchAgg, paymentAgg] = await Promise.all([
    Batch.aggregate([
      { $match: { operatorEmail: email } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: {
            $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] },
          },
          totalKgSold: {
            $sum: { $subtract: ["$totalKg", "$availableKg"] },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { operatorEmail: email, status: "VALID" } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$amount" },
        },
      },
    ]),
  ]);

  return {
    totalBatches: batchAgg[0]?.totalBatches || 0,
    openBatches: batchAgg[0]?.openBatches || 0,
    totalKgSold: batchAgg[0]?.totalKgSold || 0,
    totalRevenue: paymentAgg[0]?.totalRevenue || 0,
  };
}

export async function listAllBatchesAdmin(status?: string): Promise<IBatch[]> {
  const filter: Record<string, unknown> = {};
  if (
    status &&
    ["open", "dispatched", "delivered", "cancelled"].includes(status)
  ) {
    filter.status = status;
  }
  return Batch.find(filter).sort({ createdAt: -1 });
}
