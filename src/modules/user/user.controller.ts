import type { Response } from "express";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import {
  getUserByEmail,
  listUsers,
  setOperatorVerification,
  updateUserProfile,
} from "./user.service.js";

export async function getMeController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user?.email) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const user = await getUserByEmail(req.user.email);
  if (!user) {
    res.status(404).json({ success: false, message: "User not found." });
    return;
  }

  res.status(200).json({ success: true, user });
}

export async function updateMeController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user?.email) {
    res.status(401).json({ success: false, message: "Unauthorized." });
    return;
  }

  const updated = await updateUserProfile(req.user.email, req.body || {});
  if (!updated) {
    res.status(404).json({ success: false, message: "User not found." });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user: updated,
  });
}

export async function adminListUsersController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const role =
    typeof req.query.role === "string" ? req.query.role.trim() : undefined;
  const users = await listUsers(role);
  res.status(200).json({ success: true, users });
}

export async function adminVerifyOperatorController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const id = String(req.params.id || "");
  const isVerified =
    typeof req.body?.isVerified === "boolean" ? req.body.isVerified : true;

  const updated = await setOperatorVerification(id, isVerified);
  if (!updated) {
    res.status(404).json({
      success: false,
      message: "Operator account not found.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: updated.isVerified
      ? "Operator verified successfully."
      : "Operator unverified.",
    user: updated,
  });
}
