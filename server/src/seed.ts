import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import { Product } from "./models/index.js";

const products = [
  { name: "Fresh Apples", price: 120, originalPrice: 140, category: "Fruits", unit: "kg", stock: 50, isOrganic: true, rating: 4.5, reviewCount: 32, image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400" },
  { name: "Bananas", price: 60, originalPrice: 70, category: "Fruits", unit: "dozen", stock: 80, rating: 4.3, reviewCount: 21, image: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400" },
  { name: "Tomatoes", price: 40, originalPrice: 50, category: "Vegetables", unit: "kg", stock: 100, rating: 4.1, reviewCount: 18, image: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400" },
  { name: "Spinach", price: 30, originalPrice: 35, category: "Vegetables", unit: "bunch", stock: 60, isOrganic: true, rating: 4.4, reviewCount: 12, image: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400" },
  { name: "Full Cream Milk", price: 66, originalPrice: 68, category: "Dairy", unit: "litre", stock: 120, rating: 4.6, reviewCount: 45, image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?w=400" },
  { name: "Paneer", price: 90, originalPrice: 100, category: "Dairy", unit: "250g", stock: 40, rating: 4.5, reviewCount: 27, image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400" },
];

const seed = async () => {
  await connectDB();
  await Product.deleteMany({});
  await Product.insertMany(products);
  console.log(`Seeded ${products.length} products`);
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});