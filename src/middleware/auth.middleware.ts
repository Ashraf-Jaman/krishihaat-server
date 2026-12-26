import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import { User, type IUser } from "../modules/user/user.model.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    email: string;
    role?: string;
    id?: string;
  };
  dbUser?: IUser;
}

interface TokenPayload extends JwtPayload {
  email?: string;
  role?: string;
  id?: string;
}

export function verifyToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Unauthorized: Missing Bearer token.",
    });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      success: false,
      message: "Unauthorized: Empty token.",
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as TokenPayload;
    if (!decoded.email) {
      res.status(401).json({
        success: false,
        message: "Unauthorized: Invalid token payload.",
      });
      return;
    }

    req.user = {
      email: decoded.email.toLowerCase(),
      role: decoded.role,
      id: decoded.id,
    };
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Unauthorized: Invalid or expired token.",
    });
  }
}

async function loadUserAndCheckRole(
  req: AuthenticatedRequest,
  res: Response,
  allowedRoles: Array<"user" | "operator" | "admin">
): Promise<IUser | null> {
  if (!req.user?.email) {
    res.status(401).json({
      success: false,
      message: "Unauthorized: User not authenticated.",
    });
    return null;
  }

  const dbUser = await User.findOne({ email: req.user.email });
  if (!dbUser) {
    res.status(401).json({
      success: false,
      message: "Unauthorized: User account not found.",
    });
    return null;
  }

  if (!allowedRoles.includes(dbUser.role)) {
    res.status(403).json({
      success: false,
      message: "Forbidden: You do not have permission for this resource.",
    });
    return null;
  }

  req.dbUser = dbUser;
  return dbUser;
}

export async function verifyUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await loadUserAndCheckRole(req, res, ["user"]);
  if (user) next();
}

export async function verifyOperator(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await loadUserAndCheckRole(req, res, ["operator"]);
  if (user) next();
}

export async function verifyVerifiedOperator(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await loadUserAndCheckRole(req, res, ["operator"]);
  if (!user) return;

  if (!user.isVerified) {
    res.status(403).json({
      success: false,
      message:
        "Forbidden: Your operator account is waiting for admin verification.",
    });
    return;
  }

  next();
}

export async function verifyAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await loadUserAndCheckRole(req, res, ["admin"]);
  if (user) next();
}
