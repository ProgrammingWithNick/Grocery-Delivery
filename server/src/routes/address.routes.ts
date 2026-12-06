import { Router } from "express";
import {
  getAddresses,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from "../controllers/address.controller.js";
import { protect } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.use(protect);

router.get("/", asyncHandler(getAddresses));
router.post("/", asyncHandler(createAddress));
router.put("/:id", asyncHandler(updateAddress));
router.put("/:id/default", asyncHandler(setDefaultAddress));
router.delete("/:id", asyncHandler(deleteAddress));

export default router;