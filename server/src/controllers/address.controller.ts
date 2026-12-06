import { Response } from "express";
import mongoose from "mongoose";
import { Address } from "../models/index.js";
import { AuthRequest } from "../middleware/auth.js";

const FIELDS = ["label", "address", "city", "state", "zip", "isDefault", "lat", "lng"] as const;

const pick = (body: any) => {
  const data: Record<string, any> = {};
  for (const f of FIELDS) if (body[f] !== undefined) data[f] = body[f];
  return data;
};

export const getAddresses = async (req: AuthRequest, res: Response) => {
  const addresses = await Address.find({ userId: req.userId }).sort({ isDefault: -1, createdAt: -1 });
  res.json(addresses);
};

export const createAddress = async (req: AuthRequest, res: Response) => {
  const { label, address, city, state, zip, lat, lng } = req.body;
  if (!label || !address || !city || !state || !zip || lat == null || lng == null) {
    return res.status(400).json({ message: "label, address, city, state, zip, lat and lng are required" });
  }

  const count = await Address.countDocuments({ userId: req.userId });
  const data = pick(req.body);
  // first address is always the default
  if (count === 0) data.isDefault = true;

  if (data.isDefault) {
    await Address.updateMany({ userId: req.userId }, { isDefault: false });
  }

  const created = await Address.create({ ...data, userId: req.userId });
  res.status(201).json(created);
};

export const updateAddress = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Address not found" });

  const data = pick(req.body);
  if (data.isDefault) {
    await Address.updateMany({ userId: req.userId, _id: { $ne: id } }, { isDefault: false });
  }

  const updated = await Address.findOneAndUpdate({ _id: id, userId: req.userId }, data, {
    new: true,
    runValidators: true,
  });
  if (!updated) return res.status(404).json({ message: "Address not found" });
  res.json(updated);
};

export const setDefaultAddress = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Address not found" });

  const target = await Address.findOne({ _id: id, userId: req.userId });
  if (!target) return res.status(404).json({ message: "Address not found" });

  await Address.updateMany({ userId: req.userId }, { isDefault: false });
  target.isDefault = true;
  await target.save();
  res.json(target);
};

export const deleteAddress = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Address not found" });

  const deleted = await Address.findOneAndDelete({ _id: id, userId: req.userId });
  if (!deleted) return res.status(404).json({ message: "Address not found" });

  // if the default was deleted, make the newest remaining one the default
  if (deleted.isDefault) {
    const next = await Address.findOne({ userId: req.userId }).sort({ createdAt: -1 });
    if (next) {
      next.isDefault = true;
      await next.save();
    }
  }
  res.json({ message: "Address deleted" });
};