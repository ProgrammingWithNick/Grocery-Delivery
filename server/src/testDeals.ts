import "dotenv/config";
import { notifyMonthlyDeals } from "./utils/email.js";

const deals = [
  { name: "Fresh Apples", price: 120, originalPrice: 140, image: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400" },
  { name: "Bananas", price: 60, originalPrice: 70, image: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400" },
  { name: "Paneer", price: 90, originalPrice: 100 },
];

const ok = await notifyMonthlyDeals({ name: "Nikhil", email: process.env.SMTP_USER as string }, deals);
console.log(ok ? "Sent. Check your inbox." : "Failed.");
process.exit(0);