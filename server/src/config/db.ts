
import mongoose from "mongoose";

let connectionPromise: Promise<typeof mongoose> | null = null;

const connectDB = async (): Promise<void> => {
  const mongoURI = process.env.MONGODB_URI;

  if (!mongoURI) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  // Reuse existing connection
  if (mongoose.connection.readyState === 1) {
    return;
  }

  // Reuse connection attempt if one is already running
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoURI)
      .then((mongooseInstance) => {
        console.log("MongoDB Connected Successfully!");
        return mongooseInstance;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error("MongoDB Connection Failed:", error);
        throw error;
      });
  }

  await connectionPromise;
};

export default connectDB;
