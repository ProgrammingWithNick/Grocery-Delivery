import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User, DeliveryPartner } from "../models/index.js";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}

export interface PartnerRequest extends Request {
  partnerId?: string;
}

// ---------- Customer / admin ----------
export const protect = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string; type?: string };

    // a delivery partner token must not work on customer routes
    if (decoded.type === "partner") {
      return res.status(403).json({ message: "Delivery partners cannot use this route" });
    }

    const user = await User.findById(decoded.id).select("role");
    if (!user) return res.status(401).json({ message: "User no longer exists" });

    req.userId = decoded.id;
    req.userRole = user.role;
    next();
  } catch {
    return res.status(401).json({ message: "Token invalid or expired" });
  }
};

export const adminOnly = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== "admin") {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
};

// ---------- Delivery partner ----------
export const protectPartner = async (req: PartnerRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string; type?: string };

    if (decoded.type !== "partner") {
      return res.status(403).json({ message: "Delivery partner access only" });
    }

    const partner = await DeliveryPartner.findById(decoded.id).select("isActive");
    if (!partner) return res.status(401).json({ message: "Partner no longer exists" });
    if (!partner.isActive) return res.status(403).json({ message: "Your account is disabled" });

    req.partnerId = decoded.id;
    next();
  } catch {
    return res.status(401).json({ message: "Token invalid or expired" });
  }
};