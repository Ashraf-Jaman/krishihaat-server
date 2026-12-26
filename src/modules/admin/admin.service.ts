import { Batch } from "../batch/batch.model.js";
import { Payment } from "../payment/payment.model.js";
import { User } from "../user/user.model.js";

export async function getAdminStats() {
  const [userAgg, batchCount, paymentAgg, revenueByCategory] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          totalOperators: {
            $sum: { $cond: [{ $eq: ["$role", "operator"] }, 1, 0] },
          },
          pendingOperators: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$role", "operator"] },
                    { $eq: ["$isVerified", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Batch.countDocuments(),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
    ]),
    Payment.aggregate([
      { $match: { status: "VALID" } },
      {
        $lookup: {
          from: "batches",
          localField: "batchId",
          foreignField: "_id",
          as: "batch",
        },
      },
      { $unwind: { path: "$batch", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $ifNull: ["$batch.category", "Other"] },
          revenue: { $sum: "$amount" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
  ]);

  return {
    totalUsers: userAgg[0]?.totalUsers || 0,
    totalOperators: userAgg[0]?.totalOperators || 0,
    pendingOperators: userAgg[0]?.pendingOperators || 0,
    totalBatches: batchCount,
    totalRevenue: paymentAgg[0]?.totalRevenue || 0,
    revenueByCategory: revenueByCategory.map((item) => ({
      category: item._id,
      revenue: item.revenue,
      orders: item.orders,
    })),
  };
}
