import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  batchId: Types.ObjectId;
  tranId: string;
  valId?: string;
  amount: number;
  currency: string;
  status: "VALID" | "FAILED" | "CANCELLED";
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    tranId: { type: String, required: true },
    valId: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "BDT" },
    status: {
      type: String,
      enum: ["VALID", "FAILED", "CANCELLED"],
      required: true,
    },
    cardType: { type: String, default: "SSLCommerz" },
    buyerEmail: { type: String, required: true, lowercase: true },
    operatorEmail: { type: String, required: true, lowercase: true },
    cropName: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "payments" }
);

paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ operatorEmail: 1 });
paymentSchema.index({ tranId: 1 });

export const Payment =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", paymentSchema);
