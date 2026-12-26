import type { Request, Response } from "express";
import {
  askHarvestAssistant,
  generateBatchDescription,
} from "./ai.service.js";

export async function harvestAssistantController(
  req: Request,
  res: Response
): Promise<void> {
  const question = String(req.body?.question || "").trim();
  if (!question) {
    res.status(400).json({
      success: false,
      message: "হারভেস্ট অ্যাসিস্ট্যান্টকে একটি প্রশ্ন লিখুন।",
    });
    return;
  }

  const result = await askHarvestAssistant(question);
  res.status(200).json({
    success: true,
    ...result,
  });
}

export async function describeBatchController(
  req: Request,
  res: Response
): Promise<void> {
  const cropName = String(req.body?.cropName || "").trim();
  const district = String(req.body?.district || "").trim();
  const keywords = String(req.body?.keywords || "").trim();

  if (!cropName || !district) {
    res.status(400).json({
      success: false,
      message: "Crop name and district are required.",
    });
    return;
  }

  const result = await generateBatchDescription({
    cropName,
    district,
    keywords,
  });
  res.status(200).json({
    success: true,
    ...result,
  });
}
