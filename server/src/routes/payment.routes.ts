import { Router } from "express";
import { createPayment, verifyPayment } from "../controllers/payment.controller.js";
import { protect } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.use(protect);

router.post("/create", asyncHandler(createPayment));
router.post("/verify", asyncHandler(verifyPayment));

export default router;