import { Router } from "express";
import {
  createPartner,
  loginPartner,
  getPartnerMe,
  getAvailableOrders,
  getMyDeliveries,
  acceptOrder,
  markOutForDelivery,
  updateLocation,
  completeDelivery,
  releaseOrder,
} from "../controllers/delivery.controller.js";
import { protect, adminOnly, protectPartner } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

// ---------- no login ----------
router.post("/login", asyncHandler(loginPartner));

// ---------- admin ----------
router.post("/partners", protect, adminOnly, asyncHandler(createPartner));

// ---------- partner (needs partner token) ----------
router.get("/me", protectPartner, asyncHandler(getPartnerMe));
router.get("/my-orders", protectPartner, asyncHandler(getMyDeliveries));
router.get("/orders/available", protectPartner, asyncHandler(getAvailableOrders));
router.put("/orders/:id/accept", protectPartner, asyncHandler(acceptOrder));
router.put("/orders/:id/release", protectPartner, asyncHandler(releaseOrder));
router.put("/orders/:id/status", protectPartner, asyncHandler(markOutForDelivery));
router.put("/orders/:id/location", protectPartner, asyncHandler(updateLocation));
router.put("/orders/:id/deliver", protectPartner, asyncHandler(completeDelivery));

export default router;