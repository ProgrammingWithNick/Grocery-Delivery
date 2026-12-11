import crypto from "node:crypto";
import { Response } from "express";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { Order, User } from "../models/index.js";
import { AuthRequest } from "../middleware/auth.js";
import { notifyOrderPlaced } from "../utils/email.js";

const getRazorpay = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) throw new Error("Razorpay keys are missing in .env");
  return { client: new Razorpay({ key_id, key_secret }), key_id, key_secret };
};

// ============================================================
// POST /api/payments/create
// Body: { orderId }
// Creates (or reuses) the Razorpay order for an unpaid order.
// The amount comes from the database, never from the browser.
// ============================================================
export const createPayment = async (req: AuthRequest, res: Response) => {
  const { orderId } = req.body;
  if (!mongoose.isValidObjectId(orderId)) return res.status(404).json({ message: "Order not found" });

  const order = await Order.findOne({ _id: orderId, userId: req.userId });
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.paymentMethod !== "razorpay") {
    return res.status(400).json({ message: "This order is not an online payment order" });
  }
  if (order.isPaid) return res.status(400).json({ message: "This order is already paid" });
  if (order.status !== "Placed") {
    return res.status(400).json({ message: `Order is ${order.status}, so it can not be paid` });
  }

  const { client, key_id } = getRazorpay();

  // a customer who closed the window can pay again with the same Razorpay order
  if (!order.razorpayOrderId) {
    const rzpOrder = await client.orders.create({
      amount: Math.round(order.total * 100), // Razorpay uses paise
      currency: "INR",
      receipt: String(order._id),
      notes: { orderId: String(order._id) },
    });
    order.razorpayOrderId = rzpOrder.id;
    await order.save();
  }

  const user = await User.findById(req.userId).select("name email phone");

  res.json({
    keyId: key_id,
    razorpayOrderId: order.razorpayOrderId,
    amount: Math.round(order.total * 100),
    currency: "INR",
    prefill: { name: user?.name || "", email: user?.email || "", contact: user?.phone || "" },
  });
};

// ============================================================
// POST /api/payments/verify
// Body: { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Checks Razorpay's signature. Only then the order becomes paid.
// ============================================================
export const verifyPayment = async (req: AuthRequest, res: Response) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (
    !mongoose.isValidObjectId(orderId) ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({ message: "Missing payment details" });
  }

  const order = await Order.findOne({ _id: orderId, userId: req.userId });
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.razorpayOrderId !== razorpay_order_id) {
    return res.status(400).json({ message: "This payment does not match the order" });
  }

  const { key_secret } = getRazorpay();
  const expected = crypto
    .createHmac("sha256", key_secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(String(razorpay_signature));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(400).json({ message: "Payment verification failed" });
  }

  if (order.isPaid) return res.json({ paid: true }); // already confirmed

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, isPaid: false, status: { $ne: "Cancelled" } },
    { isPaid: true, razorpayPaymentId: razorpay_payment_id },
    { new: true }
  );

  if (!updated) {
    return res.status(409).json({
      message: "This order was cancelled before the payment was confirmed. Please contact support for a refund.",
    });
  }

  // the order email (with the delivery code) is sent only after payment
  notifyOrderPlaced(updated).catch(console.error);

  res.json({ paid: true });
};