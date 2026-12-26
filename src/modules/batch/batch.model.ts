import mongoose, { Schema, type Document, type Types } from "mongoose";
import { CROP_CATEGORIES, type CropCategory } from "../crop/crop.model.js";

export type BatchStatus = "open" | "dispatched" | "delivered" | "cancelled";

export interface IBatch extends Document {
  cropId: Types.ObjectId;
  cropName: string;
  category: CropCategory;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: Date;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: BatchStatus;
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  createdAt: Date;
}

const batchSchema = new Schema<IBatch>(
  {
    cropId: { type: Schema.Types.ObjectId, ref: "Crop", required: true },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, enum: CROP_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["open", "dispatched", "delivered", "cancelled"],
      default: "open",
    },
    operatorName: { type: String, required: true, trim: true },
    operatorEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    farmName: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "batches" }
);

batchSchema.index({ status: 1, createdAt: -1 });
batchSchema.index({ category: 1, district: 1 });
batchSchema.index({ operatorEmail: 1 });

export const Batch =
  mongoose.models.Batch || mongoose.model<IBatch>("Batch", batchSchema);
