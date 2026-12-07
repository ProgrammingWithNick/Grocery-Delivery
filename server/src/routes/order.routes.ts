import { Router } from "express";
import {
  placeOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus,
  trackOrder,
} from "../controllers/order.controller.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.use(protect);

router.post("/", asyncHandler(placeOrder));
router.get("/", asyncHandler(getMyOrders));

router.get("/:id/track", asyncHandler(trackOrder));

// admin routes: "/all" must be BEFORE "/:id"
router.get("/all", adminOnly, asyncHandler(getAllOrders));
router.put("/:id/status", adminOnly, asyncHandler(updateOrderStatus));

router.get("/:id", asyncHandler(getOrderById));
router.put("/:id/cancel", asyncHandler(cancelOrder));

export default router;