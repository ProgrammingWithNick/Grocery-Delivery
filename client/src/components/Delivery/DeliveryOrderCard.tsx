import { MapPinIcon, PackageCheckIcon, PhoneIcon, UndoIcon, KeyRoundIcon } from "lucide-react";
import type { Order } from "../../types";

type Props = {
    order: Order;
    tab: "available" | "active" | "completed";
    handleUpdateStatus: (orderId: string, status: string) => void;
    setOtpModal: (orderId: string | null) => void;
    setCancelModal: (orderId: string | null) => void;
};

const STATUS_COLORS: Record<string, string> = {
    Placed: "bg-blue-100 text-blue-800",
    Confirmed: "bg-amber-100 text-amber-800",
    Preparing: "bg-indigo-100 text-indigo-800",
    "Out for Delivery": "bg-purple-100 text-purple-800",
    Delivered: "bg-green-100 text-green-800",
    Cancelled: "bg-red-100 text-red-800",
};

// the order is waiting for pickup: the partner can start it or give it back
const BEFORE_PICKUP = ["Placed", "Confirmed", "Preparing"];

export default function DeliveryOrderCard({ order, tab, handleUpdateStatus, setOtpModal, setCancelModal }: Props) {
    const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || "₹";

    const customer = (order as any).user as { name?: string; phone?: string } | null;
    const address = order.shippingAddress;
    const items = order.items ?? [];

    const beforePickup = BEFORE_PICKUP.includes(order.status);
    const outForDelivery = order.status === "Out for Delivery";
    const collectCash = (order as any).paymentMethod === "cod" && !(order as any).isPaid;

    return (
        <div className="bg-white rounded-2xl border border-app-border p-5 space-y-4">
            {/* header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="font-semibold text-zinc-900">#{order._id.slice(-6).toUpperCase()}</p>
                    <p className="text-xs text-zinc-500">{new Date(order.createdAt).toLocaleString()}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[order.status] || "bg-zinc-100 text-zinc-700"}`}>
                    {order.status}
                </span>
            </div>

            {/* customer + address */}
            <div className="space-y-2 text-sm text-zinc-600">
                {customer?.name && (
                    <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-zinc-900">{customer.name}</p>
                        {customer.phone && (
                            <a href={`tel:${customer.phone}`} className="inline-flex items-center gap-1.5 text-app-green font-medium">
                                <PhoneIcon className="size-4" /> {customer.phone}
                            </a>
                        )}
                    </div>
                )}
                {address && (
                    <p className="flex items-start gap-2">
                        <MapPinIcon className="size-4 mt-0.5 shrink-0 text-zinc-400" />
                        <span>
                            {address.address}, {address.city}, {address.state} {address.zip}
                        </span>
                    </p>
                )}
            </div>

            {/* items */}
            <ul className="flex flex-wrap gap-2">
                {items.map((item, i) => (
                    <li key={i} className="flex items-center gap-2 bg-app-cream rounded-lg pr-3">
                        <img src={item.image} alt={item.name} className="size-10 rounded-lg object-cover" />
                        <span className="text-xs text-zinc-700">
                            {item.name} × {item.quantity}
                        </span>
                    </li>
                ))}
            </ul>

            {/* total */}
            <div className="flex items-center justify-between border-t border-dashed border-app-border pt-3 text-sm">
                <span className="text-zinc-500">{collectCash ? "Collect cash" : "Paid"}</span>
                <span className="font-bold text-zinc-900">
                    {currencySymbol}
                    {Number(order.total).toFixed(2)}
                </span>
            </div>

            {/* actions: only for active deliveries */}
            {tab === "active" && (
                <div className="flex flex-wrap gap-2">
                    {beforePickup && (
                        <>
                            {/* 1. Mark picked up -> status "Out for Delivery" */}
                            <button
                                type="button"
                                onClick={() => handleUpdateStatus(order._id, "Out for Delivery")}
                                className="flex-1 min-w-40 inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-white bg-app-green rounded-xl hover:bg-app-green-light transition-colors"
                            >
                                <PackageCheckIcon className="size-4" /> Mark picked up
                            </button>

                            {/* 2. Cancel -> give the order back to other partners */}
                            <button
                                type="button"
                                onClick={() => setCancelModal(order._id)}
                                className="flex-1 min-w-40 inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
                            >
                                <UndoIcon className="size-4" /> Cancel / give back
                            </button>
                        </>
                    )}

                    {/* after pickup: finish with the customer's code (no cancel here) */}
                    {outForDelivery && (
                        <button
                            type="button"
                            onClick={() => setOtpModal(order._id)}
                            className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-white bg-app-green rounded-xl hover:bg-app-green-light transition-colors"
                        >
                            <KeyRoundIcon className="size-4" /> Complete delivery (enter OTP)
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}