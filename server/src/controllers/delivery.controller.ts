import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import jwt, { SignOptions } from "jsonwebtoken";
import { DeliveryPartner, Order } from "../models/index.js";
import { PartnerRequest } from "../middleware/auth.js";
import { notifyOrderStatus } from "../utils/email.js";

// type: "partner" is what separates this token from a customer token
const signPartnerToken = (id: string) =>
  jwt.sign({ id, type: "partner" }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
  });

const partnerResponse = (p: any) => ({
  id: p.id,
  name: p.name,
  email: p.email,
  phone: p.phone,
  avatar: p.avatar,
  vehicleType: p.vehicleType,
  isActive: p.isActive,
});

// Orders in these statuses can be picked up by a partner
const OPEN_STATUSES = ["Confirmed", "Preparing"];

// The OTP belongs to the customer. The partner must never see it.
const withoutOtp = (order: any) => {
  const obj = order.toObject();
  delete obj.deliveryOtp;
  return obj;
};

// ============================================================
// POST /api/delivery/partners  (admin only)
// Create a partner account.
// ============================================================
export const createPartner = async (req: Request, res: Response) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const phone = String(req.body.phone || "").trim();
  const vehicleType = req.body.vehicleType || "bike";

  if (!name || !email || !password || !phone) {
    return res.status(400).json({ message: "Name, email, password and phone are required" });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  const exists = await DeliveryPartner.findOne({ email });
  if (exists) return res.status(409).json({ message: "A partner with this email already exists" });

  const hashed = await bcrypt.hash(password, 10);
  const partner = await DeliveryPartner.create({ name, email, password: hashed, phone, vehicleType });

  res.status(201).json(partnerResponse(partner));
};

// ============================================================
// POST /api/delivery/login
// ============================================================
export const loginPartner = async (req: Request, res: Response) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const partner = await DeliveryPartner.findOne({ email });
  if (!partner) return res.status(404).json({ message: "No partner account found with this email" });

  const isMatch = await bcrypt.compare(password, partner.password);
  if (!isMatch) return res.status(401).json({ message: "Wrong password" });

  if (!partner.isActive) return res.status(403).json({ message: "Your account is disabled" });

  res.json({ token: signPartnerToken(partner.id), partner: partnerResponse(partner) });
};

// ============================================================
// GET /api/delivery/me
// ============================================================
export const getPartnerMe = async (req: PartnerRequest, res: Response) => {
  const partner = await DeliveryPartner.findById(req.partnerId).select("-password");
  if (!partner) return res.status(404).json({ message: "Partner not found" });
  res.json(partner);
};

// ============================================================
// GET /api/delivery/orders/available
// Orders that are Confirmed or Preparing and have no partner yet.
// ============================================================
export const getAvailableOrders = async (_req: PartnerRequest, res: Response) => {
  const orders = await Order.find({
    deliveryPartnerId: null,
    status: { $in: OPEN_STATUSES },
  })
    .select("-deliveryOtp -liveLocation")
    .populate("userId", "name phone")
    .sort({ createdAt: 1 }); // oldest first

  res.json(orders);
};

// ============================================================
// GET /api/delivery/my-orders
// Orders assigned to the logged-in partner. Optional ?status=Delivered
// ============================================================
export const getMyDeliveries = async (req: PartnerRequest, res: Response) => {
  const filter: Record<string, any> = { deliveryPartnerId: req.partnerId };
  if (req.query.status) filter.status = String(req.query.status);

  const orders = await Order.find(filter)
    .select("-deliveryOtp")
    .populate("userId", "name phone")
    .sort({ createdAt: -1 });

  res.json(orders);
};

// ============================================================
// PUT /api/delivery/orders/:id/accept
// Take an order. The database update is atomic, so if two partners
// press accept at the same time, only one of them gets it.
// ============================================================
export const acceptOrder = async (req: PartnerRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const order = await Order.findOneAndUpdate(
    { _id: id, deliveryPartnerId: null, status: { $in: OPEN_STATUSES } },
    { deliveryPartnerId: req.partnerId },
    { new: true }
  ).select("-deliveryOtp");

  if (!order) {
    return res.status(409).json({
      message: "Order is not available (already taken, cancelled, or not confirmed yet)",
    });
  }
  res.json(order);
};

// ============================================================
// PUT /api/delivery/orders/:id/status
// Partner marks the order as "Out for Delivery" (pickup done).
// ============================================================
export const markOutForDelivery = async (req: PartnerRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  // only the assigned partner can change this order
  const order = await Order.findOne({ _id: id, deliveryPartnerId: req.partnerId });
  if (!order) return res.status(404).json({ message: "Order not found or not assigned to you" });

  if (!OPEN_STATUSES.includes(order.status)) {
    return res.status(400).json({ message: `Cannot start delivery. Order is ${order.status}` });
  }

  order.status = "Out for Delivery";
  order.statusHistory.push({ status: "Out for Delivery", timestamp: new Date() });
  await order.save();

  res.json(withoutOtp(order));

  // tell the customer the order is on the way
  notifyOrderStatus(order).catch(console.error);
};

// ============================================================
// PUT /api/delivery/orders/:id/location
// Partner sends live location. Body: { "lat": 22.47, "lng": 70.06 }
// The app should call this every few seconds while delivering.
// ============================================================
export const updateLocation = async (req: PartnerRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ message: "Valid lat and lng are required" });
  }

  const order = await Order.findOneAndUpdate(
    {
      _id: id,
      deliveryPartnerId: req.partnerId,
      status: { $nin: ["Delivered", "Cancelled"] },
    },
    { liveLocation: { lat, lng } },
    { new: true }
  ).select("liveLocation status");

  if (!order) {
    return res.status(404).json({ message: "Active order not found or not assigned to you" });
  }
  res.json({ liveLocation: order.liveLocation, status: order.status });
};

// ============================================================
// PUT /api/delivery/orders/:id/deliver
// Finish delivery. Body: { "otp": "1936" }
// The customer tells the partner this 4-digit code at the door.
// ============================================================
export const completeDelivery = async (req: PartnerRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const otp = String(req.body.otp || "").trim();
  if (!otp) return res.status(400).json({ message: "OTP is required" });

  const order = await Order.findOne({ _id: id, deliveryPartnerId: req.partnerId });
  if (!order) return res.status(404).json({ message: "Order not found or not assigned to you" });

  if (order.status !== "Out for Delivery") {
    return res.status(400).json({ message: "Mark the order as Out for Delivery first" });
  }
  if (order.deliveryOtp !== otp) {
    return res.status(400).json({ message: "Wrong OTP" });
  }

  order.status = "Delivered";
  order.statusHistory.push({ status: "Delivered", timestamp: new Date() });
  if (order.paymentMethod === "cod") order.isPaid = true; // cash is collected at the door
  order.set("liveLocation", null); // stop tracking
  await order.save();

  res.json(withoutOtp(order));

  // tell the customer the order was delivered
  notifyOrderStatus(order).catch(console.error);
};

// ============================================================
// PUT /api/delivery/orders/:id/release
// Partner gives an order back (before the delivery starts).
// The order goes back to "available" for other partners.
// ============================================================
export const releaseOrder = async (req: PartnerRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });

  const order = await Order.findOneAndUpdate(
    {
      _id: id,
      deliveryPartnerId: req.partnerId,
      status: { $in: ["Placed", "Confirmed", "Preparing"] },
    },
    { deliveryPartnerId: null, liveLocation: null },
    { new: true }
  ).select("status");

  if (!order) {
    return res.status(400).json({ message: "You can only give back an order before the delivery starts" });
  }
  res.json({ message: "Order given back", orderId: order._id });
};