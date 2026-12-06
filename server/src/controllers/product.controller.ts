import { Request, Response } from "express";
import { Product } from "../models/index.js";

// ============================================================
// GET /api/products
// Public. List products with search, filter, sort and pagination.
// Query examples:
//   ?search=milk
//   ?category=Fruits
//   ?organic=true
//   ?sort=priceLow   (priceLow | priceHigh | rating | newest)
//   ?page=2&limit=10
// ============================================================
export const getProducts = async (req: Request, res: Response) => {
  const { search, category, organic, sort, page = "1", limit = "20" } = req.query;

  // Build the database filter from the query params
  const filter: Record<string, any> = {};
  if (search) filter.name = { $regex: String(search), $options: "i" }; // case-insensitive name search
  if (category) filter.category = String(category);                     // exact category match
  if (organic === "true") filter.isOrganic = true;                      // only organic products

  // Map the sort name from the URL to a MongoDB sort (1 = low to high, -1 = high to low)
  const sortMap: Record<string, any> = {
    priceLow: { price: 1 },
    priceHigh: { price: -1 },
    rating: { rating: -1 },
    newest: { createdAt: -1 },
  };
  const sortBy = sortMap[String(sort)] || { createdAt: -1 }; // default: newest first

  // Pagination: page is at least 1, limit is between 1 and 100
  const pageNum = Math.max(parseInt(String(page)) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(String(limit)) || 20, 1), 100);

  // Get the products and the total count at the same time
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

// ============================================================
// GET /api/products/flash-deals
// Public. Products that are in stock and really have a discount
// (originalPrice is higher than price). Highest original price first, max 20.
// ============================================================
export const getFlashDeals = async (_req: Request, res: Response) => {
  const products = await Product.find({
    stock: { $gt: 0 },                                // in stock
    originalPrice: { $gt: 0 },                        // has an original price
    $expr: { $gt: ["$originalPrice", "$price"] },     // original price is higher than selling price
  })
    .sort({ originalPrice: -1 })
    .limit(20);

  res.json(products);
};

// ============================================================
// GET /api/products/categories
// Public. Returns a list of unique category names, e.g. ["Dairy", "Fruits"].
// ============================================================
export const getCategories = async (_req: Request, res: Response) => {
  const categories = await Product.distinct("category");
  res.json(categories);
};

// ============================================================
// GET /api/products/:id
// Public. Get one product. Returns 404 if the id is wrong or not found.
// ============================================================
export const getProductById = async (req: Request, res: Response) => {
  // .catch(() => null) handles an invalid id format without crashing
  const product = await Product.findById(req.params.id).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

// ============================================================
// POST /api/products
// Admin only. Create a new product.
// Required: name, price, image, category
// ============================================================
export const createProduct = async (req: Request, res: Response) => {
  const { name, price, image, category } = req.body;
  if (!name || price == null || !image || !category) {
    return res.status(400).json({ message: "name, price, image and category are required" });
  }
  const product = await Product.create(req.body);
  res.status(201).json(product);
};

// ============================================================
// PUT /api/products/:id
// Admin only. Update a product. Returns the updated product.
// ============================================================
export const updateProduct = async (req: Request, res: Response) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,           // return the updated version
    runValidators: true, // check the schema rules on update
  }).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

// ============================================================
// DELETE /api/products/:id
// Admin only. Delete a product.
// ============================================================
export const deleteProduct = async (req: Request, res: Response) => {
  const product = await Product.findByIdAndDelete(req.params.id).catch(() => null);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json({ message: "Product deleted" });
};