import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./src/config/db.js";
import authRoutes from "./src/routes/auth.routes.js";
import { notFound, errorHandler } from "./src/middleware/error.js";
import productRoutes from "./src/routes/product.routes.js";
import addressRoutes from "./src/routes/address.routes.js";
import orderRoutes from "./src/routes/order.routes.js";
import deliveryRoutes from "./src/routes/delivery.routes.js";
import adminRoutes from "./src/routes/admin.routes.js";
import uploadRoutes from "./src/routes/upload.routes.js";
import { serve } from "inngest/express";
import { inngest } from "./src/inngest/client.js";
import { functions } from "./src/inngest/functions.js";

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/products", productRoutes);

app.use("/api/addresses", addressRoutes);
app.use("/api/orders", orderRoutes);

app.use("/api/upload", uploadRoutes);

app.use("/api/delivery", deliveryRoutes);
app.use("/api/inngest", serve({ client: inngest, functions }));
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch {
    process.exit(1);
  }
};

startServer();