import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middleware/auth.middleware.js";
import {
  createCropController,
  deleteCropController,
  getCropsController,
  updateCropController,
} from "./crop.controller.js";

const cropRouter = Router();

cropRouter.get("/", getCropsController);
cropRouter.post("/", verifyToken, verifyAdmin, createCropController);
cropRouter.patch("/:id", verifyToken, verifyAdmin, updateCropController);
cropRouter.delete("/:id", verifyToken, verifyAdmin, deleteCropController);

export default cropRouter;
