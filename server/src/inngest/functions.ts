import { inngest } from "../inngest/client.js";

import { Order, Product } from "../models/index.js";
import { User } from "../models/index.js";
import { notifyMonthlyDeals } from "../utils/email.js";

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
        paymentMethod: "razorpay",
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

// ============================================================
// Runs on the 1st of every month at 10:00 AM (India time).
// Sends the top discounted products to every customer.
// ============================================================
export const monthlyDealsEmail = inngest.createFunction(
  { id: "monthly-deals-email", triggers: [{ cron: "TZ=Asia/Kolkata 0 10 1 * *" }] },
  async ({ step }) => {
    // 1. top 6 discounted products that are in stock
    const deals = await step.run("load-deals", async () => {
      const products = await Product.find({
        stock: { $gt: 0 },
        originalPrice: { $gt: 0 },
        $expr: { $gt: ["$originalPrice", "$price"] },
      })
        .sort({ originalPrice: -1 })
        .limit(6)
        .lean();

      return products.map((p) => ({
        name: p.name,
        price: p.price,
        originalPrice: p.originalPrice,
        image: p.image,
      }));
    });

    if (deals.length === 0) return { sent: 0, reason: "no deals" };

    // 2. all customers
    const users = await step.run("load-users", async () => {
      const list = await User.find({ role: "user" }).select("name email").lean();
      return list.map((u) => ({ name: u.name, email: u.email }));
    });

    // 3. send in batches of 25, one step per batch (a failed batch retries alone)
    let sent = 0;
    for (let i = 0; i < users.length; i += 25) {
      const batch = users.slice(i, i + 25);
      const count = await step.run(`send-batch-${i / 25}`, async () => {
        let ok = 0;
        for (const u of batch) {
          if (await notifyMonthlyDeals(u, deals)) ok++;
        }
        return ok;
      });
      sent += count;
    }

    return { sent, total: users.length };
  }
);

// every function must be in this list
export const functions = [cancelUnpaidOrders, lowStockCheck, monthlyDealsEmail];