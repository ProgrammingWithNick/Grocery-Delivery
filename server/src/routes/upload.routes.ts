import { Router } from "express";
import { uploadAvatar, uploadProductImage } from "../controllers/upload.controller.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { uploadImage } from "../middleware/upload.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.post("/avatar", protect, uploadImage, asyncHandler(uploadAvatar));
router.post("/product", protect, adminOnly, uploadImage, asyncHandler(uploadProductImage));

export default router;