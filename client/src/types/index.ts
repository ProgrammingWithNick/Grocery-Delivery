export interface User {
    id: string;                    // login and register send "id"
    _id?: string;                  // /auth/me sends "_id"
    name: string;
    email: string;
    phone?: string;
    avatar?: string;
    role: "user" | "admin";
    addresses?: Address[];
    createdAt?: string;
    updatedAt?: string;
}

export interface Address {
    _id: string;
    label: string;
    address: string;
    city: string;
    state: string;
    zip: string;
    isDefault: boolean;
    lat?: number | null;           // optional: only set when the customer shares location
    lng?: number | null;
}

export interface Category {
    slug: string;
    name: string;
    image: string;
}

export interface Product {
    _id: string;
    id?: string;                   // copied from _id in the pages
    name: string;
    description: string;
    price: number;
    originalPrice: number;
    image: string;
    category: string;
    unit: string;
    stock: number;
    isOrganic: boolean;
    rating: number;
    reviewCount: number;
    discount: number;              // worked out from originalPrice and price
    createdAt: string;
}

export interface CartItem {
    product: Product;
    quantity: number;
}

export interface OrderItem {
    productId?: string;
    name: string;
    image: string;
    price: number;
    quantity: number;
    unit: string;
}

export interface DeliveryPartner {
    _id: string;
    name: string;
    email: string;
    phone: string;
    avatar: string;
    vehicleType: "bike" | "scooter" | "car";
    isActive: boolean;
    createdAt: string;
}

export interface Order {
    _id: string;
    user: string | { _id: string; name: string; email: string; phone?: string };
    items: OrderItem[];
    shippingAddress: Omit<Address, "_id" | "isDefault">;
    paymentMethod: string;
    subtotal: number;
    deliveryFee: number;
    tax: number;
    total: number;
    status: string;
    statusHistory: { status: string; timestamp: string; note?: string }[];
    deliveryPartner: DeliveryPartner | null;
    deliveryOtp: string;
    liveLocation?: { lat: number; lng: number } | null;
    isPaid: boolean;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    createdAt: string;
}