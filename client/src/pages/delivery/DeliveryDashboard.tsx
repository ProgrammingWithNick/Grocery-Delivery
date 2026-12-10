import { useCallback, useEffect, useRef, useState } from "react";
import { PackageIcon, NavigationIcon } from "lucide-react";
import toast from "react-hot-toast";
import OtpModal from "../../components/Delivery/OtpModal";
import CancelModal from "../../components/Delivery/CancelModal";
import DeliveryOrderCard from "../../components/Delivery/DeliveryOrderCard";
import Loading from "../../components/Loading";
import type { Order } from "../../types";
import partnerApi from "../../lib/partnerApi";
import { getErrorMessage } from "../../lib/api";

type Tab = "available" | "active" | "completed";

const TABS: { key: Tab; label: string }[] = [
    { key: "available", label: "Available" },
    { key: "active", label: "Active" },
    { key: "completed", label: "Completed" },
];

const FINAL = ["Delivered", "Cancelled"];
const LIST_REFRESH_MS = 15000;     // look for new orders
const LOCATION_SEND_MS = 8000;     // send the live location

// the backend names the customer "userId" (populated), the cards use "user"
const normalizeOrder = (o: any): Order =>
    ({ ...o, user: o.userId && typeof o.userId === "object" ? o.userId : null }) as Order;

export default function DeliveryDashboard() {
    const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || "₹";

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<Tab>("active");
    const [tracking, setTracking] = useState(false);
    const [accepting, setAccepting] = useState<string | null>(null);

    // OTP modal
    const [otpModal, setOtpModal] = useState<string | null>(null);
    const [otp, setOtp] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Cancel (give back) modal
    const [cancelModal, setCancelModal] = useState<string | null>(null);
    const [cancelReason, setCancelReason] = useState("");

    // latest GPS position from the phone
    const positionRef = useRef<{ lat: number; lng: number } | null>(null);

    const fetchOrders = useCallback(
        async (silent = false) => {
            if (!silent) setLoading(true);
            try {
                if (tab === "available") {
                    const { data } = await partnerApi.get("/delivery/orders/available");
                    setOrders((data as any[]).map(normalizeOrder));
                } else {
                    const { data } = await partnerApi.get("/delivery/my-orders");
                    const list = (data as any[]).map(normalizeOrder);
                    setOrders(
                        list.filter((o) => (tab === "active" ? !FINAL.includes(o.status) : FINAL.includes(o.status)))
                    );
                }
            } catch (err) {
                if (!silent) toast.error(getErrorMessage(err));
            } finally {
                if (!silent) setLoading(false);
            }
        },
        [tab]
    );

    // load when the tab changes, and look for changes every 15 seconds
    useEffect(() => {
        fetchOrders();
        if (tab === "completed") return;

        const timer = setInterval(() => {
            if (!document.hidden) fetchOrders(true);
        }, LIST_REFRESH_MS);
        return () => clearInterval(timer);
    }, [fetchOrders, tab]);

    // share live location: read the GPS, and send it for every order that is Out for Delivery
    useEffect(() => {
        if (!tracking) return;

        if (!navigator.geolocation) {
            toast.error("Your browser does not support location");
            setTracking(false);
            return;
        }

        const watchId = navigator.geolocation.watchPosition(
            (pos) => {
                positionRef.current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            },
            () => {
                toast.error("Could not read your location. Please allow location access.");
                setTracking(false);
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
        );

        const timer = setInterval(async () => {
            const position = positionRef.current;
            if (!position) return;

            try {
                const { data } = await partnerApi.get("/delivery/my-orders", { params: { status: "Out for Delivery" } });
                await Promise.all(
                    (data as { _id: string }[]).map((o) =>
                        partnerApi.put(`/delivery/orders/${o._id}/location`, position)
                    )
                );
            } catch {
                // one failed send is fine, the next one will try again
            }
        }, LOCATION_SEND_MS);

        return () => {
            navigator.geolocation.clearWatch(watchId);
            clearInterval(timer);
            positionRef.current = null;
        };
    }, [tracking]);

    const handleAccept = async (orderId: string) => {
        setAccepting(orderId);
        try {
            await partnerApi.put(`/delivery/orders/${orderId}/accept`);
            toast.success("Order accepted");
            setTab("active");
        } catch (err) {
            // for example "Order is not available (already taken...)"
            toast.error(getErrorMessage(err));
            fetchOrders(true);
        } finally {
            setAccepting(null);
        }
    };

    const handleUpdateStatus = async (orderId: string, status: string) => {
        if (status !== "Out for Delivery") {
            toast.error(`Status "${status}" is not supported`);
            return;
        }

        try {
            await partnerApi.put(`/delivery/orders/${orderId}/status`);
            toast.success("Delivery started");
            if (!tracking) toast("Turn on \"Share Location\" so the customer can follow you.", { icon: "📍" });
            await fetchOrders(true);
        } catch (err) {
            toast.error(getErrorMessage(err));
        }
    };

    const handleComplete = async () => {
        if (!otpModal || !otp) return;
        setSubmitting(true);
        try {
            await partnerApi.put(`/delivery/orders/${otpModal}/deliver`, { otp: otp.trim() });
            toast.success("Delivered! Great job.");
            setOtpModal(null);
            setOtp("");
            await fetchOrders(true);
        } catch (err) {
            // for example "Wrong OTP": the modal stays open so the partner can try again
            toast.error(getErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    // "cancel" gives the order back so another partner can take it
    const handleCancel = async () => {
        if (!cancelModal) return;
        setSubmitting(true);
        try {
            await partnerApi.put(`/delivery/orders/${cancelModal}/release`, { reason: cancelReason });
            toast.success("Order given back");
            setCancelModal(null);
            setCancelReason("");
            await fetchOrders(true);
        } catch (err) {
            toast.error(getErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Tabs + Tracking toggle */}
            <div className="flex items-center gap-2 flex-wrap">
                {TABS.map(({ key, label }) => (
                    <button key={key} onClick={() => setTab(key)} className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors ${tab === key ? "bg-app-green text-white" : "bg-white text-zinc-600 hover:bg-app-cream border border-app-border"}`}>
                        {label}
                    </button>
                ))}
                <div className="ml-auto">
                    <button onClick={() => setTracking((prev) => !prev)} className={`px-4 py-2 text-sm font-medium rounded-xl transition-colors flex items-center gap-1.5 ${tracking ? "bg-green-600 text-white" : "bg-white text-zinc-600 border border-app-border hover:bg-app-cream"}`}>
                        <NavigationIcon className={`w-3.5 h-3.5 ${tracking ? "animate-pulse" : ""}`} />
                        {tracking ? "Sharing Location" : "Share Location"}
                    </button>
                </div>
            </div>

            {/* Orders */}
            {loading ? (
                <Loading />
            ) : orders.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-app-border">
                    <PackageIcon className="size-12 text-app-border mx-auto mb-3" />
                    <p className="text-lg font-semibold text-zinc-900 mb-1">No {tab} deliveries</p>
                    <p className="text-sm text-zinc-500">
                        {tab === "available"
                            ? "Confirmed orders waiting for a partner will appear here"
                            : tab === "active"
                                ? "You'll see new assignments here"
                                : "Completed deliveries will appear here"}
                    </p>
                </div>
            ) : tab === "available" ? (
                <div className="space-y-4">
                    {orders.map((order) => (
                        <div key={order._id} className="bg-white rounded-2xl border border-app-border p-5 flex flex-wrap items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="font-semibold text-zinc-900">#{order._id.slice(-6).toUpperCase()}</p>
                                <p className="text-sm text-zinc-500">
                                    {order.items?.length ?? 0} items · {currencySymbol}{Number(order.total).toFixed(2)}
                                </p>
                                <p className="text-sm text-zinc-600 mt-1 truncate">
                                    {order.shippingAddress?.address}, {order.shippingAddress?.city}
                                </p>
                            </div>
                            <button
                                onClick={() => handleAccept(order._id)}
                                disabled={accepting === order._id}
                                className="px-5 py-2.5 text-sm font-semibold bg-app-green text-white rounded-xl hover:bg-app-green-light transition-colors disabled:opacity-60"
                            >
                                {accepting === order._id ? "Accepting..." : "Accept order"}
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="space-y-4">
                    {orders.map((order) => (
                        <DeliveryOrderCard
                            key={order._id}
                            order={order}
                            tab={tab}
                            handleUpdateStatus={handleUpdateStatus}
                            setOtpModal={setOtpModal}
                            setCancelModal={setCancelModal}
                        />
                    ))}
                </div>
            )}

            {/* OTP Modal */}
            {otpModal && <OtpModal setOtpModal={setOtpModal} otp={otp} setOtp={setOtp} handleComplete={handleComplete} submitting={submitting} />}
            {/* Cancel Modal */}
            {cancelModal && <CancelModal setCancelModal={setCancelModal} cancelReason={cancelReason} setCancelReason={setCancelReason} handleCancel={handleCancel} submitting={submitting} />}
        </div>
    );
}