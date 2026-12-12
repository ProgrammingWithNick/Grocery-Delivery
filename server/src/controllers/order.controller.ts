import { Response } from "express";
import mongoose from "mongoose";
import { Order, Product, Address } from "../models/index.js";
import { AuthRequest } from "../middleware/auth.js";
import { notifyOrderPlaced, notifyOrderStatus } from "../utils/email.js";
import { randomInt } from "node:crypto";

const DELIVERY_FEE = 30;
const FREE_DELIVERY_ABOVE = 500;
const TAX_RATE = 0.05;

const STATUSES = ["Placed", "Confirmed", "Preparing", "Out for Delivery", "Delivered", "Cancelled"];

const round = (n: number) => Math.round(n * 100) / 100;
const makeOtp = () => String(randomInt(100000, 1000000));

export const placeOrder = async (req: AuthRequest, res: Response) => {
  const { items, addressId, shippingAddress, paymentMethod: rawMethod = "cod" } = req.body;

  // only these two payment methods are accepted
  const paymentMethod = ["cod", "razorpay"].includes(rawMethod) ? rawMethod : null;
  if (!paymentMethod) return res.status(400).json({ message: "Invalid payment method" });

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Cart is empty" });
  }

  // 1. shipping address: saved address or one sent directly
  let shipping: any = shippingAddress;
  if (addressId) {
    if (!mongoose.isValidObjectId(addressId)) return res.status(400).json({ message: "Invalid address" });
    const saved = await Address.findOne({ _id: addressId, userId: req.userId }).lean();
    if (!saved) return res.status(404).json({ message: "Address not found" });
    shipping = saved;
  }
  if (!shipping) return res.status(400).json({ message: "Shipping address is required" });

  // 2. merge duplicate products and validate quantities
  const qtyMap = new Map<string, number>();
  for (const it of items) {
    const qty = Number(it.quantity);
    if (!mongoose.isValidObjectId(it.productId) || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ message: "Invalid item in cart" });
    }
    qtyMap.set(it.productId, (qtyMap.get(it.productId) || 0) + qty);
  }

  // 3. load products from the database (prices never come from the frontend)
  const products = await Product.find({ _id: { $in: [...qtyMap.keys()] } });
  if (products.length !== qtyMap.size) {
    return res.status(404).json({ message: "One or more products not found" });
  }

  const orderItems = products.map((p) => ({
    productId: p._id,
    name: p.name,
    image: p.image,
    price: p.price,
    quantity: qtyMap.get(p.id) as number,
    unit: p.unit,
  }));

  // 4. reduce stock atomically; roll back if any item is short
  const reduced: { id: any; qty: number }[] = [];
  for (const it of orderItems) {
    const ok = await Product.findOneAndUpdate(
      { _id: it.productId, stock: { $gte: it.quantity } },
      { $inc: { stock: -it.quantity } }
    );
    if (!ok) {
      for (const r of reduced) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
      return res.status(400).json({ message: `Not enough stock for ${it.name}` });
    }
    reduced.push({ id: it.productId, qty: it.quantity });
  }

  // 5. totals
  const subtotal = round(orderItems.reduce((sum, it) => sum + it.price * it.quantity, 0));
  const deliveryFee = subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const tax = round(subtotal * TAX_RATE);
  const total = round(subtotal + deliveryFee + tax);

  try {
    const order = await Order.create({
      userId: req.userId,
      items: orderItems,
      shippingAddress: shipping,
      paymentMethod,
      subtotal,
      deliveryFee,
      tax,
      total,
      status: "Placed",
      statusHistory: [{ status: "Placed", timestamp: new Date() }],
      deliveryOtp: makeOtp(),
      isPaid: false,
    });
    res.status(201).json(order);

    // Cash on Delivery: email now (with the delivery code).
    // Online payment: the email is sent after the payment is verified.
    if (paymentMethod === "cod") notifyOrderPlaced(order).catch(console.error);
  } catch (err) {
    // order failed to save: put stock back
    for (const r of reduced) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
    throw err;
  }
};

export const getMyOrders = async (req: AuthRequest, res: Response) => {
  const orders = await Order.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.json(orders);
};

export const getOrderById = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const filter: Record<string, any> = { _id: id };
  if (req.userRole !== "admin") filter.userId = req.userId;

  const order = await Order.findOne(filter).populate("deliveryPartnerId", "name phone vehicleType avatar");
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json(order);
};

export const cancelOrder = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const order = await Order.findOne({ _id: id, userId: req.userId });
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.status !== "Placed") {
    return res.status(400).json({ message: "Order can only be cancelled while it is Placed" });
  }
  // a paid online order needs a refund, so it can not be cancelled here
  if (order.paymentMethod === "razorpay" && order.isPaid) {
    return res.status(400).json({ message: "This order is already paid. Please contact support for a refund." });
  }

  order.status = "Cancelled";
  order.statusHistory.push({ status: "Cancelled", timestamp: new Date() });
  await order.save();

  // give the stock back
  for (const it of order.items) {
    await Product.updateOne({ _id: it.productId }, { $inc: { stock: it.quantity ?? 0 } });
  }
  res.json(order);

  notifyOrderStatus(order).catch(console.error);
};

// ---------- admin ----------

export const getAllOrders = async (req: AuthRequest, res: Response) => {
  const { status } = req.query;
  const filter: Record<string, any> = {};
  if (status) filter.status = String(status);

  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .populate("userId", "name email phone")
    .populate("deliveryPartnerId", "name phone");
  res.json(orders);
};

export const updateOrderStatus = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(", ")}` });
  }

  const order = await Order.findById(id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.status === "Delivered" || order.status === "Cancelled") {
    return res.status(400).json({ message: `Order is already ${order.status}` });
  }

  // an unpaid online order can only be cancelled, not confirmed
  if (order.paymentMethod === "razorpay" && !order.isPaid && status !== "Cancelled") {
    return res.status(400).json({ message: "This order is not paid yet" });
  }

  const wasCancelled = status === "Cancelled";
  order.status = status;
  order.statusHistory.push({ status, timestamp: new Date() });
  if (status === "Delivered") order.isPaid = true; // Cash on Delivery is paid on arrival
  await order.save();

  if (wasCancelled) {
    for (const it of order.items) {
      await Product.updateOne({ _id: it.productId }, { $inc: { stock: it.quantity ?? 0 } });
    }
  }
  res.json(order);

  notifyOrderStatus(order).catch(console.error);
};

// ============================================================
// GET /api/orders/:id/track
// Customer sees status, timeline, delivery partner and live location.
// Admin can track any order.
// ============================================================
export const trackOrder = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const filter: Record<string, any> = { _id: id };
  if (req.userRole !== "admin") filter.userId = req.userId; // customers see only their own

  const order = await Order.findOne(filter)
    .select("status statusHistory liveLocation shippingAddress deliveryPartnerId")
    .populate("deliveryPartnerId", "name phone vehicleType avatar");
  if (!order) return res.status(404).json({ message: "Order not found" });

  const shipping: any = order.shippingAddress;
  res.json({
    orderId: order._id,
    status: order.status,
    statusHistory: order.statusHistory,
    liveLocation: order.liveLocation,
    destination: { lat: shipping?.lat, lng: shipping?.lng },
    deliveryPartner: order.deliveryPartnerId,
  });
};