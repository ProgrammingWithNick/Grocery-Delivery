import { Response } from "express";
import { User } from "../models/index.js";
import { uploadBuffer } from "../config/cloudinary.js";
import { AuthRequest } from "../middleware/auth.js";

// ============================================================
// POST /api/upload/avatar   (any logged-in user)
// Form field: image. Saves the URL in the user's avatar field.
// ============================================================
export const uploadAvatar = async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ message: "Please choose an image" });

  const result = await uploadBuffer(req.file.buffer, "freshkart/avatars", [
    { width: 400, height: 400, crop: "fill", gravity: "face" },
  ]);

  const user = await User.findByIdAndUpdate(req.userId, { avatar: result.secure_url }, { new: true }).select(
    "-password"
  );
  if (!user) return res.status(404).json({ message: "User not found" });

  res.json({ avatar: result.secure_url, user });
};

// ============================================================
// POST /api/upload/product   (admin only)
// Form field: image. Returns the URL. Put it in the product's "image" field
// when you create or update the product.
// ============================================================
export const uploadProductImage = async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ message: "Please choose an image" });

  const result = await uploadBuffer(req.file.buffer, "freshkart/products", [
    { width: 800, height: 800, crop: "limit" },
  ]);

  res.status(201).json({ url: result.secure_url });
};