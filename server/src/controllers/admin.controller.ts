import { Response } from "express";
import mongoose from "mongoose";
import { User, Product, Order, DeliveryPartner } from "../models/index.js";
import { AuthRequest } from "../middleware/auth.js";

// escape special characters so a search like "a(b" does not break the regex
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ============================================================
// GET /api/admin/dashboard
// Totals, revenue, orders per status, low stock, recent orders.
// ============================================================
export const getDashboard = async (_req: AuthRequest, res: Response) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    totalProducts,
    outOfStock,
    totalPartners,
    totalOrders,
    todayOrders,
    statusCounts,
    revenueAgg,
    lowStock,
    recentOrders,
  ] = await Promise.all([
    User.countDocuments({ role: "user" }),
    Product.countDocuments(),
    Product.countDocuments({ stock: { $lte: 0 } }),
    DeliveryPartner.countDocuments(),
    Order.countDocuments(),
    Order.countDocuments({ createdAt: { $gte: startOfToday } }),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    // revenue = money from delivered orders only
    Order.aggregate([
      { $match: { status: "Delivered" } },
      { $group: { _id: null, revenue: { $sum: "$total" } } },
    ]),
    Product.find({ stock: { $lte: 10 } }).select("name stock category").sort({ stock: 1 }).limit(10),
    Order.find().sort({ createdAt: -1 }).limit(5).populate("userId", "name email"),
  ]);

  // turn [{_id:"Placed",count:2}] into { Placed: 2 }, with 0 for missing statuses
  const ordersByStatus: Record<string, number> = {
    Placed: 0,
    Confirmed: 0,
    Preparing: 0,
    "Out for Delivery": 0,
    Delivered: 0,
    Cancelled: 0,
  };
  for (const s of statusCounts) ordersByStatus[s._id] = s.count;

  res.json({
    totalUsers,
    totalProducts,
    outOfStock,
    totalPartners,
    totalOrders,
    todayOrders,
    revenue: revenueAgg[0]?.revenue || 0,
    ordersByStatus,
    lowStock,
    recentOrders,
  });
};

// ============================================================
// GET /api/admin/users
// Query: ?search=nikhil&page=1&limit=20
// ============================================================
export const getUsers = async (req: AuthRequest, res: Response) => {
  const { search, page = "1", limit = "20" } = req.query;

  const filter: Record<string, any> = {};
  if (search) {
    const rx = { $regex: escapeRegex(String(search)), $options: "i" };
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const pageNum = Math.max(parseInt(String(page)) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(String(limit)) || 20, 1), 100);

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  res.json({ users, total, page: pageNum, pages: Math.ceil(total / limitNum) });
};

// ============================================================
// PUT /api/admin/users/:id/role
// Body: { "role": "admin" } or { "role": "user" }
// ============================================================
export const updateUserRole = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "User not found" });
  if (!["user", "admin"].includes(role)) {
    return res.status(400).json({ message: 'Role must be "user" or "admin"' });
  }
  if (id === req.userId) {
    return res.status(400).json({ message: "You cannot change your own role" });
  }

  const user = await User.findByIdAndUpdate(id, { role }, { new: true }).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};

// ============================================================
// DELETE /api/admin/users/:id
// Deletes the user and, through the model hook, their addresses and orders.
// ============================================================
export const deleteUser = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "User not found" });
  if (id === req.userId) {
    return res.status(400).json({ message: "You cannot delete your own account" });
  }

  const user = await User.findByIdAndDelete(id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ message: "User deleted" });
};

// ============================================================
// GET /api/admin/partners
// All delivery partners, with how many orders each one delivered.
// ============================================================
export const getPartners = async (_req: AuthRequest, res: Response) => {
  const [partners, delivered] = await Promise.all([
    DeliveryPartner.find().select("-password").sort({ createdAt: -1 }),
    Order.aggregate([
      { $match: { status: "Delivered", deliveryPartnerId: { $ne: null } } },
      { $group: { _id: "$deliveryPartnerId", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map<string, number>(delivered.map((d) => [String(d._id), d.count]));

  res.json(
    partners.map((p) => ({
      ...p.toObject(),
      deliveredCount: countMap.get(p.id) || 0,
    }))
  );
};

// ============================================================
// PUT /api/admin/partners/:id/active
// Enable or disable a partner. Body: { "isActive": false }
// If the body is empty, the current value is flipped.
// ============================================================
export const setPartnerActive = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Partner not found" });

  const partner = await DeliveryPartner.findById(id).select("-password");
  if (!partner) return res.status(404).json({ message: "Partner not found" });

  partner.isActive = typeof req.body.isActive === "boolean" ? req.body.isActive : !partner.isActive;
  await partner.save();
  res.json(partner);
};

// ============================================================
// DELETE /api/admin/partners/:id
// Orders keep working: their partner is set to null (Prisma's SetNull).
// ============================================================
export const deletePartner = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Partner not found" });

  const partner = await DeliveryPartner.findByIdAndDelete(id);
  if (!partner) return res.status(404).json({ message: "Partner not found" });

  await Order.updateMany({ deliveryPartnerId: id }, { deliveryPartnerId: null });
  res.json({ message: "Partner deleted" });
};

// ============================================================
// PUT /api/admin/orders/:id/assign
// Body: { "partnerId": "..." }
// Admin gives an order to a delivery partner.
// ============================================================
export const assignPartnerToOrder = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { partnerId } = req.body;

  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Order not found" });
  if (!mongoose.isValidObjectId(partnerId)) {
    return res.status(400).json({ message: "A valid partnerId is required" });
  }

  const partner = await DeliveryPartner.findById(partnerId).select("name phone vehicleType isActive");
  if (!partner) return res.status(404).json({ message: "Partner not found" });
  if (!partner.isActive) return res.status(400).json({ message: "This partner is disabled" });

  // a finished order can not be given to anyone
  const order = await Order.findOneAndUpdate(
    { _id: id, status: { $nin: ["Delivered", "Cancelled"] } },
    { deliveryPartnerId: partner._id, liveLocation: null },
    { new: true }
  ).select("status");

  if (!order) {
    return res.status(400).json({ message: "Order not found, or it is already Delivered or Cancelled" });
  }

  res.json({
    orderId: order._id,
    status: order.status,
    deliveryPartner: {
      _id: partner._id,
      name: partner.name,
      phone: partner.phone,
      vehicleType: partner.vehicleType,
    },
  });
};