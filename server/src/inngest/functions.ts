import { inngest } from "../inngest/client.js";

import { Order, Product } from "../models/index.js";

// ============================================================
// Runs every 10 minutes.
// Cancels online-payment ("stripe") orders that are still unpaid after
// 30 minutes, and puts the stock back. Cash on Delivery orders are never touched.
// ============================================================
export const cancelUnpaidOrders = inngest.createFunction(
  { id: "cancel-unpaid-orders", triggers: [{ cron: "*/10 * * * *" }] },
  async ({ step }) => {
    const cancelled = await step.run("cancel-stale-orders", async () => {
      const cutoff = new Date(Date.now() - 30 * 60 * 1000);

      const stale = await Order.find({
        status: "Placed",
        isPaid: false,
        paymentMethod: "stripe",
        createdAt: { $lt: cutoff },
      }).select("_id");

      let count = 0;
      for (const s of stale) {
        // the filter makes sure an order paid a moment ago is not cancelled
        const order = await Order.findOneAndUpdate(
          { _id: s._id, status: "Placed", isPaid: false },
          {
            status: "Cancelled",
            $push: { statusHistory: { status: "Cancelled", timestamp: new Date() } },
          },
          { new: true }
        );
        if (!order) continue;

        for (const it of order.items) {
          await Product.updateOne({ _id: it.productId }, { $inc: { stock: it.quantity ?? 0 } });
        }
        count++;
      }
      return count;
    });

    return { cancelled };
  }
);

// ============================================================
// Runs every day at 9:00 AM.
// Finds products with low stock. For now it only logs them;
// later you can send an email to the admin from here.
// ============================================================
export const lowStockCheck = inngest.createFunction(
  { id: "low-stock-check", triggers: [{ cron: "TZ=Asia/Kolkata 0 9 * * *" }] },
  async ({ step }) => {
    const low = await step.run("find-low-stock", async () => {
      const products = await Product.find({ stock: { $lte: 10 } }).select("name stock").lean();
      return products.map((p) => ({ name: p.name, stock: p.stock }));
    });

    console.log("Low stock products:", low);
    return { count: low.length };
  }
);

// every function must be in this list
export const functions = [cancelUnpaidOrders, lowStockCheck];