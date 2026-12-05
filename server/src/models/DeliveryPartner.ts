import { Schema, model, InferSchemaType } from "mongoose";

const deliveryPartnerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    phone: { type: String, required: true },
    avatar: { type: String, default: "" },
    vehicleType: { type: String, default: "bike" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type IDeliveryPartner = InferSchemaType<typeof deliveryPartnerSchema>;
export const DeliveryPartner = model("DeliveryPartner", deliveryPartnerSchema);