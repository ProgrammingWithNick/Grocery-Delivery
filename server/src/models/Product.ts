import { Schema, model, InferSchemaType } from "mongoose";

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    price: { type: Number, required: true },
    originalPrice: { type: Number, default: 0 },
    image: { type: String, required: true },
    category: { type: String, required: true, index: true },
    unit: { type: String, default: "piece" },
    stock: { type: Number, default: 0 },
    isOrganic: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type IProduct = InferSchemaType<typeof productSchema>;
export const Product = model("Product", productSchema);