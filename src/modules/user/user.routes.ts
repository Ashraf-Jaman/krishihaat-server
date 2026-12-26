import { Router } from "express";
import { verifyToken } from "../../middleware/auth.middleware.js";
import { getMeController, updateMeController } from "./user.controller.js";

const userRouter = Router();

userRouter.get("/me", verifyToken, getMeController);
userRouter.patch("/me", verifyToken, updateMeController);

export default userRouter;
