import { Batch } from "../batch/batch.model.js";
import {
  CROP_CATEGORIES,
  Crop,
  type CropCategory,
  type ICrop,
} from "./crop.model.js";

export async function listCrops(activeOnly = false): Promise<ICrop[]> {
  const filter = activeOnly ? { isActive: true } : {};
  return Crop.find(filter).sort({ createdAt: -1 });
}

export async function createCrop(input: {
  name: string;
  category: CropCategory;
  image: string;
  season: string;
  description: string;
  isActive?: boolean;
}): Promise<ICrop> {
  if (!CROP_CATEGORIES.includes(input.category)) {
    throw new Error("Invalid crop category.");
  }

  const existing = await Crop.findOne({
    name: { $regex: `^${input.name.trim()}$`, $options: "i" },
  });
  if (existing) {
    throw new Error("A crop with this name already exists.");
  }

  return Crop.create({
    name: input.name.trim(),
    category: input.category,
    image: input.image.trim(),
    season: input.season.trim(),
    description: input.description.trim(),
    isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
  });
}

export async function updateCrop(
  cropId: string,
  input: Partial<{
    name: string;
    category: CropCategory;
    image: string;
    season: string;
    description: string;
    isActive: boolean;
  }>
): Promise<ICrop | null> {
  const crop = await Crop.findById(cropId);
  if (!crop) return null;

  if (input.name !== undefined && input.name.trim()) {
    crop.name = input.name.trim();
  }
  if (input.category !== undefined) {
    if (!CROP_CATEGORIES.includes(input.category)) {
      throw new Error("Invalid crop category.");
    }
    crop.category = input.category;
  }
  if (input.image !== undefined && input.image.trim()) {
    crop.image = input.image.trim();
  }
  if (input.season !== undefined && input.season.trim()) {
    crop.season = input.season.trim();
  }
  if (input.description !== undefined && input.description.trim()) {
    crop.description = input.description.trim();
  }
  if (typeof input.isActive === "boolean") {
    crop.isActive = input.isActive;
  }

  await crop.save();
  return crop;
}

export async function deleteCrop(cropId: string): Promise<{ deleted: boolean }> {
  const usedInBatch = await Batch.exists({ cropId });
  if (usedInBatch) {
    throw new Error(
      "Cannot delete crop because it is used by existing harvest batches. Deactivate it instead."
    );
  }

  const res = await Crop.findByIdAndDelete(cropId);
  return { deleted: Boolean(res) };
}
