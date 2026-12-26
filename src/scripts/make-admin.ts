import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { User } from "../modules/user/user.model.js";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run make-admin -- <user-email>");
    process.exitCode = 1;
    return;
  }

  await connectDb();
  const user = await User.findOne({ email });
  if (!user) {
    console.error(
      `No account found for ${email}. Sign up first at /register, then run this command again.`
    );
    process.exitCode = 1;
    return;
  }

  user.role = "admin";
  user.isVerified = false;
  await user.save();
  console.log(`${user.email} is now an admin.`);
}

main()
  .catch((err) => {
    console.error("Failed to make admin:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
