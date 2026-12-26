import dotenv from "dotenv";

dotenv.config();

const rawClientUrls = process.env.CLIENT_URL?.trim() || "http://localhost:3000";
const allowedOrigins = rawClientUrls
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: allowedOrigins[0] || "http://localhost:3000",
  allowedOrigins,
  serverUrl: process.env.SERVER_URL?.trim() || "http://localhost:5000",
  mongodbUri: process.env.MONGODB_URI?.trim() || "",
  mongodbDbName: process.env.MONGODB_DB_NAME?.trim() || "krishihaat",
  jwtSecret:
    process.env.JWT_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    "krishihaat-dev-jwt-secret-change-in-prod",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel:
    process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite",
  sslcommerzStoreId: process.env.SSLCOMMERZ_STORE_ID?.trim() || "",
  sslcommerzStorePassword: process.env.SSLCOMMERZ_STORE_PASSWORD?.trim() || "",
  sslcommerzIsLive: process.env.SSLCOMMERZ_IS_LIVE?.trim() === "true",
} as const;
