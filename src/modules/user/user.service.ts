import { User, type IUser } from "./user.model.js";

export async function getUserByEmail(email: string): Promise<IUser | null> {
  return User.findOne({ email: email.toLowerCase() });
}

export async function updateUserProfile(
  email: string,
  payload: {
    name?: string;
    image?: string;
    phone?: string;
    district?: string;
    address?: string;
    farmName?: string;
  }
): Promise<IUser | null> {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (!existing) return null;

  if (typeof payload.name === "string" && payload.name.trim()) {
    existing.name = payload.name.trim();
  }
  if (typeof payload.image === "string" && payload.image.trim()) {
    existing.image = payload.image.trim();
  }
  if (typeof payload.phone === "string") {
    existing.phone = payload.phone.trim();
  }
  if (typeof payload.district === "string") {
    existing.district = payload.district.trim();
  }
  if (typeof payload.address === "string") {
    existing.address = payload.address.trim();
  }
  if (
    existing.role === "operator" &&
    typeof payload.farmName === "string" &&
    payload.farmName.trim()
  ) {
    existing.farmName = payload.farmName.trim();
  }

  await existing.save();
  return existing;
}

export async function listUsers(role?: string): Promise<IUser[]> {
  const filter: Record<string, unknown> = {};
  if (role && ["user", "operator", "admin"].includes(role)) {
    filter.role = role;
  }
  return User.find(filter).sort({ createdAt: -1 });
}

export async function setOperatorVerification(
  userId: string,
  isVerified: boolean
): Promise<IUser | null> {
  const user = await User.findById(userId);
  if (!user || user.role !== "operator") return null;
  user.isVerified = isVerified;
  await user.save();
  return user;
}

const USER_ROLES = ["user", "operator", "admin"] as const;

export type UserRoleUpdateResult =
  | { status: "ok"; user: IUser }
  | { status: "invalid_role" }
  | { status: "not_found" }
  | { status: "self_change" };

export async function setUserRole(
  userId: string,
  role: string,
  actingUserId?: string
): Promise<UserRoleUpdateResult> {
  if (!USER_ROLES.includes(role as (typeof USER_ROLES)[number])) {
    return { status: "invalid_role" };
  }

  const user = await User.findById(userId);
  if (!user) return { status: "not_found" };

  if (actingUserId && String(user._id) === actingUserId) {
    return { status: "self_change" };
  }

  user.role = role as IUser["role"];
  if (user.role !== "operator") {
    user.isVerified = false;
  }
  await user.save();
  return { status: "ok", user };
}
