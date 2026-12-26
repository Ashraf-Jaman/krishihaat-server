import type { Request, Response } from "express";
import {
  createCrop,
  deleteCrop,
  listCrops,
  updateCrop,
} from "./crop.service.js";

export async function getCropsController(
  req: Request,
  res: Response
): Promise<void> {
  const activeOnly = req.query.activeOnly === "true";
  const crops = await listCrops(activeOnly);
  res.status(200).json({ success: true, crops });
}

export async function createCropController(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { name, category, image, season, description, isActive } =
      req.body || {};
    if (!name || !category || !image || !season || !description) {
      res.status(400).json({
        success: false,
        message: "Name, category, image, season, and description are required.",
      });
      return;
    }

    const crop = await createCrop({
      name,
      category,
      image,
      season,
      description,
      isActive,
    });
    res.status(201).json({
      success: true,
      message: "Crop created successfully.",
      crop,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : "Failed to create crop.",
    });
  }
}

export async function updateCropController(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || "");
    const crop = await updateCrop(id, req.body || {});
    if (!crop) {
      res.status(404).json({ success: false, message: "Crop not found." });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Crop updated successfully.",
      crop,
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : "Failed to update crop.",
    });
  }
}

export async function deleteCropController(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || "");
    const { deleted } = await deleteCrop(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Crop not found." });
      return;
    }
    res.status(200).json({
      success: true,
      message: "Crop deleted successfully.",
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err instanceof Error ? err.message : "Cannot delete crop.",
    });
  }
}
