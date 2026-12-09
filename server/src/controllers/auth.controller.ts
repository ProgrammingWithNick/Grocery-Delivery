import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { User } from "../models/User.js";
import { AuthRequest } from "../middleware/auth.js";
import { notifyWelcome, notifyLogin } from "../utils/email.js";

const signToken = (id: string) =>
  jwt.sign({ id }, process.env.JWT_SECRET as string, {
    expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as SignOptions["expiresIn"],
  });

// check if user is admin (emails come from ADMIN_EMAILED in .env)
const getAdminStatus = (email?: string | null): boolean => {
  if (!email) return false;

  const adminEmails = (process.env.ADMIN_EMAILED || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return adminEmails.includes(email.trim().toLowerCase());
};

const userResponse = (user: any) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  avatar: user.avatar,
  role: user.role,
});

export const register = async (req: Request, res: Response) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const phone = String(req.body.phone || "").trim();

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ message: "Please enter a valid email" });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  // email already registered
  const exists = await User.findOne({ email });
  if (exists) {
    return res.status(409).json({ message: "An account with this email already exists. Please login." });
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    password: hashed,
    phone,
    role: getAdminStatus(email) ? "admin" : "user",
  });

  res.status(201).json({
    token: signToken(user.id),
    user: userResponse(user),
  });

  // welcome email (not awaited, so register stays fast; a failed email never breaks it)
  notifyWelcome(user).catch(console.error);
};

export const login = async (req: Request, res: Response) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  // 1. account must exist
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ message: "No account found with this email. Please register first." });
  }

  // 2. password must match
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ message: "Wrong password" });
  }

  // 3. promote existing account if its email is in the admin list
  if (getAdminStatus(user.email) && user.role !== "admin") {
    user.role = "admin";
    await user.save();
  }

  res.json({
    token: signToken(user.id),
    user: userResponse(user),
  });

  // login alert email
  notifyLogin(user).catch(console.error);
};

export const getMe = async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.userId).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  const update: Record<string, string> = {};

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) return res.status(400).json({ message: "Name cannot be empty" });
    update.name = name;
  }
  if (req.body.phone !== undefined) update.phone = String(req.body.phone).trim();

  const user = await User.findByIdAndUpdate(req.userId, update, { new: true }).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user);
};