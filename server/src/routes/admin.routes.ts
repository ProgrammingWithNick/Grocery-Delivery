import { Router } from "express";
import {
  getDashboard,
  getUsers,
  updateUserRole,
  deleteUser,
  getPartners,
  setPartnerActive,
  deletePartner,
  assignPartnerToOrder,
} from "../controllers/admin.controller.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

// every route in this file needs login + admin role
router.use(protect, adminOnly);

router.get("/dashboard", asyncHandler(getDashboard));

router.get("/users", asyncHandler(getUsers));
router.put("/users/:id/role", asyncHandler(updateUserRole));
router.delete("/users/:id", asyncHandler(deleteUser));

router.get("/partners", asyncHandler(getPartners));
router.put("/partners/:id/active", asyncHandler(setPartnerActive));
router.delete("/partners/:id", asyncHandler(deletePartner));

router.put("/orders/:id/assign", asyncHandler(assignPartnerToOrder));

export default router;