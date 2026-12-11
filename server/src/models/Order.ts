import { Schema, model, InferSchemaType } from "mongoose";

const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product" },
    name: String,
    image: String,
    price: Number,
    quantity: Number,
    unit: String,
  },
  { _id: false }
);

const statusHistorySchema = new Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: { type: [orderItemSchema], default: [] },
    shippingAddress: { type: Schema.Types.Mixed, required: true },
    paymentMethod: { type: String, default: "card" },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: { type: String, default: "Placed" },
    statusHistory: { type: [statusHistorySchema], default: [] },

    deliveryPartnerId: { type: Schema.Types.ObjectId, ref: "DeliveryPartner", default: null },
    deliveryOtp: { type: String, default: "" },
    liveLocation: {
      type: new Schema({ lat: Number, lng: Number }, { _id: false }),
      default: null,
    },
    razorpayOrderId: { type: String, default: "" },
    razorpayPaymentId: { type: String, default: "" },
    isPaid: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type IOrder = InferSchemaType<typeof orderSchema>;
export const Order = model("Order", orderSchema);