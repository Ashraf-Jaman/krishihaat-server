import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import type { BatchStatus } from "./batch.model.js";
import {
  createBatch,
  deleteBatch,
  getBatchById,
  getBatchOrdersForOperator,
  getOperatorStats,
  listAllBatchesAdmin,
  listOperatorBatches,
  listPublicBatches,
  updateBatch,
  updateBatchStatus,
} from "./batch.service.js";

export async function getPublicBatchesController(
  req: Request,
  res: Response
): Promise<void> {
  const result = await listPublicBatches({
    search: typeof req.query.search === "string" ? req.query.search : undefined,
    category:
      typeof req.query.category === "string" ? req.query.category : undefined,
    district:
      typeof req.query.district === "string" ? req.query.district : undefined,
    sort: typeof req.query.sort === "string" ? req.query.sort : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 9,
    homeOnly: req.query.home === "true",
  });

  res.status(200).json({ success: true, ...result });
}

export async function getBatchByIdController(
  req: Request,
  res: Response
): Promise<void> {
  const id = String(req.params.id || "");
  const batch = await getBatchById(id);
  if (!batch) {
    res.status(404).json({ success: false, message: "Batch not found." });
    return;
  }
  res.status(200).json({ success: true, batch });
}

export async function getOperatorBatchesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }
  const batches = await listOperatorBatches(req.dbUser.email);
  res.status(200).json({ success: true, batches });
}

export async function getOperatorStatsController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.dbUser) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }
  const stats = await getOperatorStats(req.dbUser.email);
  res.status(200).json({ success: true, stats });
}

export async function createBatchController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }
    const batch = await createBatch(req.dbUser, req.body || {});
    res.status(201).json({
      success: true,
      message: "Harvest batch created successfully.",
      batch,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : "Failed to create batch.",
    });
  }
}

export async function updateBatchController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }
    const id = String(req.params.id || "");
    const batch = await updateBatch(req.dbUser.email, id, req.body || {});
    res.status(200).json({
      success: true,
      message: "Batch updated successfully.",
      batch,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update batch.";
    res.status(msg.startsWith("Forbidden") ? 403 : 400).json({
      success: false,
      message: msg,
    });
  }
}

export async function deleteBatchController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }
    const id = String(req.params.id || "");
    await deleteBatch(req.dbUser.email, id);
    res.status(200).json({
      success: true,
      message: "Batch deleted successfully.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to delete batch.";
    res.status(msg.startsWith("Forbidden") ? 403 : 400).json({
      success: false,
      message: msg,
    });
  }
}

export async function updateBatchStatusController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }
    const id = String(req.params.id || "");
    const status = req.body?.status as BatchStatus;
    const batch = await updateBatchStatus(req.dbUser.email, id, status);
    res.status(200).json({
      success: true,
      message: `Batch marked as ${batch.status}.`,
      batch,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to update batch status.";
    res.status(msg.startsWith("Forbidden") ? 403 : 400).json({
      success: false,
      message: msg,
    });
  }
}

export async function getBatchOrdersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.dbUser) {
      res.status(401).json({ success: false, message: "Unauthorized." });
      return;
    }
    const id = String(req.params.id || "");
    const data = await getBatchOrdersForOperator(req.dbUser.email, id);
    res.status(200).json({ success: true, ...data });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to fetch batch orders.";
    res.status(msg.startsWith("Forbidden") ? 403 : 404).json({
      success: false,
      message: msg,
    });
  }
}

export async function adminListBatchesController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const status =
    typeof req.query.status === "string" ? req.query.status : undefined;
  const batches = await listAllBatchesAdmin(status);
  res.status(200).json({ success: true, batches });
}
