import { Request, Response } from "express";
import { Product } from "../models/index.js";

// Escapes special characters so a search like "a(b" cannot break the database query
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ============================================================
// GET /api/products
// Public. List products with search, filter, sort and pagination.
// Query examples:
//   ?search=milk          (matches name, category or description)
//   ?category=Fruits
//   ?organic=true
//   ?minPrice=50&maxPrice=200
//   ?sort=priceLow        (priceLow | priceHigh | rating | newest | discount)
//   ?page=2&limit=10
// ============================================================
export const getProducts = async (req: Request, res: Response) => {
  const { search, category, organic, sort, minPrice, maxPrice, page = "1", limit = "20" } = req.query;

  const filter: Record<string, any> = {};

  // CHANGED: search now checks name, category and description
  if (search) {
    const rx = { $regex: escapeRegex(String(search)), $options: "i" };
    filter.$or = [{ name: rx }, { category: rx }, { description: rx }];
  }

  // exact category name, ignoring upper/lower case
  if (category) filter.category = { $regex: `^${escapeRegex(String(category))}$`, $options: "i" };
  if (organic === "true") filter.isOrganic = true;

  // price range
  const min = Number(minPrice);
  const max = Number(maxPrice);
  if (minPrice && Number.isFinite(min)) filter.price = { ...filter.price, $gte: min };
  if (maxPrice && Number.isFinite(max)) filter.price = { ...filter.price, $lte: max };

  const sortMap: Record<string, any> = {
    priceLow: { price: 1 },
    priceHigh: { price: -1 },
    rating: { rating: -1 },
    newest: { createdAt: -1 },
  };

  const pageNum = Math.max(parseInt(String(page)) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(String(limit)) || 20, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  let productsQuery: Promise<any[]>;

  if (sort === "discount") {
    // biggest discount percent first
    productsQuery = Product.aggregate([
      { $match: filter },
      {
        $addFields: {
          discountPercent: {
            $cond: [
              { $gt: ["$originalPrice", "$price"] },
              { $multiply: [{ $divide: [{ $subtract: ["$originalPrice", "$price"] }, "$originalPrice"] }, 100] },
              0,
            ],
          },
        },
      },
      { $sort: { discountPercent: -1, _id: 1 } },
      { $skip: skip },
      { $limit: limitNum },
    ]);
  } else {
    const sortBy = sortMap[String(sort)] || { createdAt: -1 };
    productsQuery = Product.find(filter).sort(sortBy).skip(skip).limit(limitNum).lean();
  }

  const [products, total] = await Promise.all([productsQuery, Product.countDocuments(filter)]);

  res.json({ products, total, page: pageNum, pages: Math.ceil(total / limitNum) });
};

// ============================================================
// GET /api/products/flash-deals
// Public. In-stock products that really have a discount
// (originalPrice is higher than price). Biggest discount percent first. Max 12.
// ============================================================
export const getFlashDeals = async (_req: Request, res: Response) => {
  const products = await Product.aggregate([
    {
      $match: {
        stock: { $gt: 0 },
        originalPrice: { $gt: 0 },
        $expr: { $gt: ["$originalPrice", "$price"] },
      },
    },
    {
      $addFields: {
        discount: {
          $round: [
            { $multiply: [{ $divide: [{ $subtract: ["$originalPrice", "$price"] }, "$originalPrice"] }, 100] },
            0,
          ],
        },
      },
    },
    { $sort: { discount: -1, _id: 1 } },
    { $limit: 12 },
  ]);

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