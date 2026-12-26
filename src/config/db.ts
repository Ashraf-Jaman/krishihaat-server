import mongoose from "mongoose";
import { env } from "./env.js";

let isConnected = false;

export async function connectDb(): Promise<typeof mongoose> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (!env.mongodbUri || env.mongodbUri.includes("<username>")) {
    throw new Error("MONGODB_URI is not configured in krishihaat-server/.env");
  }

  await mongoose.connect(env.mongodbUri, {
    dbName: env.mongodbDbName,
  });

  isConnected = true;
  console.log(`Connected to MongoDB (${env.mongodbDbName})`);
  return mongoose;
}
