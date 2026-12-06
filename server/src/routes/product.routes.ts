import { Router } from "express";
import {
  getProducts,
  getCategories,
  getFlashDeals,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/product.controller.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

// ---------------- PUBLIC ROUTES (no login needed) ----------------

// GET /api/products  -> list products (search, filter, sort, pagination)
router.get("/", asyncHandler(getProducts));

// GET /api/products/categories  -> list of category names
// IMPORTANT: must be above "/:id", or "categories" is treated as an id
router.get("/categories", asyncHandler(getCategories));

// GET /api/products/flash-deals  -> discounted products that are in stock
// IMPORTANT: must be above "/:id", or "flash-deals" is treated as an id
router.get("/flash-deals", asyncHandler(getFlashDeals));

// GET /api/products/:id  -> one product (keep this AFTER the fixed routes above)
router.get("/:id", asyncHandler(getProductById));

// ---------------- ADMIN ROUTES (login + admin role needed) ----------------

// POST /api/products  -> create a product
router.post("/", protect, adminOnly, asyncHandler(createProduct));

// PUT /api/products/:id  -> update a product
router.put("/:id", protect, adminOnly, asyncHandler(updateProduct));

// DELETE /api/products/:id  -> delete a product
router.delete("/:id", protect, adminOnly, asyncHandler(deleteProduct));

export default router;