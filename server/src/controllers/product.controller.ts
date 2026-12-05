import { Request, Response } from "express";
import { Product } from "../models/index.js";

export const getProducts = async (req: Request, res: Response) => {
  const { search, category, organic, sort, page = "1", limit = "20" } = req.query;

  const filter: Record<string, any> = {};
  if (search) filter.name = { $regex: String(search), $options: "i" };
  if (category) filter.category = String(category);
  if (organic === "true") filter.isOrganic = true;

  const sortMap: Record<string, any> = {
    priceLow: { price: 1 },
    priceHigh: { price: -1 },
    rating: { rating: -1 },
    newest: { createdAt: -1 },
  };
  const sortBy = sortMap[String(sort)] || { createdAt: -1 };

  const pageNum = Math.max(parseInt(String(page)) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(String(limit)) || 20, 1), 100);

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sortBy).skip((pageNum - 1) * limitNum).limit(limitNum),
    Product.countDocuments(filter),
  ]);

  res.json({
    products,
    total,
    page: pageNum,
    pages: Math.ceil(total / limitNum),
  });
};

export const getCategories = async (_req: Request, res: Response) => {
  const categories = await Product.distinct("category");
  res.json(categories);
};

export const getProductById = async (req: Request, res: Response) => {
  const product = await Product.findById(req.params.id).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

export const createProduct = async (req: Request, res: Response) => {
  const { name, price, image, category } = req.body;
  if (!name || price == null || !image || !category) {
    return res.status(400).json({ message: "name, price, image and category are required" });
  }
  const product = await Product.create(req.body);
  res.status(201).json(product);
};

export const updateProduct = async (req: Request, res: Response) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

export const deleteProduct = async (req: Request, res: Response) => {
  const product = await Product.findByIdAndDelete(req.params.id).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json({ message: "Product deleted" });
};