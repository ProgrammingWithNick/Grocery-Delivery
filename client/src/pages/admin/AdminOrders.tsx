import React, { useState, useEffect, useCallback } from "react";
import { RefreshCwIcon, TruckIcon } from "lucide-react";
import toast from "react-hot-toast";
import type { DeliveryPartner } from "../../types";
import Loading from "../../components/Loading";
import api, { getErrorMessage } from "../../lib/api";

// must match the statuses the backend accepts
const STATUS_OPTIONS = ["Placed", "Confirmed", "Preparing", "Out for Delivery", "Delivered", "Cancelled"];

const STATUS_COLORS: Record<string, string> = {
    Placed: "bg-blue-100 text-blue-800",
    Confirmed: "bg-amber-100 text-amber-800",
    Preparing: "bg-indigo-100 text-indigo-800",
    "Out for Delivery": "bg-purple-100 text-purple-800",
    Delivered: "bg-green-100 text-green-800",
    Cancelled: "bg-red-100 text-red-800",
};

const REFRESH_MS = 15000; // reload the list every 15 seconds

// the backend names these "userId" and "deliveryPartnerId" (populated), the table uses "user" and "deliveryPartner"
const normalizeOrder = (o: any) => ({
    ...o,
    user: o.userId && typeof o.userId === "object" ? o.userId : null,
    deliveryPartner: o.deliveryPartnerId && typeof o.deliveryPartnerId === "object" ? o.deliveryPartnerId : null,
});

export default function AdminOrders() {

    const currencySymbol = import.meta.env.VITE_CURRENCY_SYMBOL || "₹"

    const [orders, setOrders] = useState<any[]>([]);
    const [partners, setPartners] = useState<DeliveryPartner[]>([]);
    const [loading, setLoading] = useState(true);
    const [assignModal, setAssignModal] = useState<string | null>(null);
    const [selectedPartner, setSelectedPartner] = useState("");
    const [assigning, setAssigning] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    // load orders and partners (silent = no spinner and no error toast, used by the auto refresh)
    const fetchData = useCallback(async (silent = false) => {
        try {
            const [ordersRes, partnersRes] = await Promise.all([
                api.get("/orders/all"),
                api.get("/admin/partners"),
            ]);
            setOrders(ordersRes.data.map(normalizeOrder));
            // only active partners can be assigned
            setPartners((partnersRes.data as DeliveryPartner[]).filter((p) => p.isActive));
        } catch (err) {
            if (!silent) toast.error(getErrorMessage(err));
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();

        // look for changes made by delivery partners
        const timer = setInterval(() => {
            if (!document.hidden) fetchData(true);
        }, REFRESH_MS);

        return () => clearInterval(timer);
    }, [fetchData]);

    const handleStatusChange = async (id: string, newStatus: string) => {
        // Delivered and Cancelled can not be undone
        if (
            (newStatus === "Delivered" || newStatus === "Cancelled") &&
            !window.confirm(`Mark this order as ${newStatus}? This cannot be changed later.`)
        ) {
            return;
        }

        setUpdatingId(id);
        try {
            const { data } = await api.put(`/orders/${id}/status`, { status: newStatus });
            setOrders((prev) => prev.map((o) => (o._id === id ? { ...o, status: data.status } : o)));
            toast.success(`Order marked as ${newStatus}`);
        } catch (err) {
            console.error("Status change failed:", err);
            toast.error(getErrorMessage(err), { duration: 6000 });
        } finally {
            setUpdatingId(null);
        }
    };

    const handleAssign = async () => {
        if (!assignModal || !selectedPartner) return;

        setAssigning(true);
        try {
            const { data } = await api.put(`/admin/orders/${assignModal}/assign`, { partnerId: selectedPartner });
            setOrders((prev) =>
                prev.map((o) => (o._id === assignModal ? { ...o, deliveryPartner: data.deliveryPartner } : o))
            );
            toast.success("Delivery partner assigned!");
            setAssignModal(null);
            setSelectedPartner("");
        } catch (err) {
            toast.error(getErrorMessage(err), { duration: 6000 });
        } finally {
            setAssigning(false);
        }
    };

    if (loading) return <Loading />

    return (
        <>
            <div className="bg-white rounded-2xl shadow-sm border border-app-border overflow-hidden">
                <div className="px-6 py-5 border-b border-app-border flex items-center justify-between">
                    <h2 className="text-xl font-semibold text-zinc-900">Orders</h2>
                    <button
                        onClick={() => fetchData(true)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-600 bg-zinc-100 rounded-lg hover:bg-zinc-200 transition-colors flex items-center gap-1.5"
                    >
                        <RefreshCwIcon className="size-3.5" /> Refresh
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-app-cream/50 text-zinc-500 uppercase text-xs font-semibold">
                            <tr>
                                <th className="px-6 py-4">Order Details</th>
                                <th className="px-6 py-4">Customer</th>
                                <th className="px-6 py-4">Total</th>
                                <th className="px-6 py-4">Delivery Partner</th>
                                <th className="px-6 py-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-app-border">
                            {orders.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-zinc-500">No orders found.</td>
                                </tr>
                            ) : (
                                orders.map((order: any) => {
                                    const isFinal = order.status === "Delivered" || order.status === "Cancelled";

                                    return (
                                        <tr key={order._id} className="hover:bg-zinc-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <p className="font-semibold text-zinc-900">#{order._id.slice(-6)}</p>
                                                <p className="text-xs text-zinc-500">{new Date(order.createdAt).toLocaleString()}</p>
                                            </td>
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-zinc-900">{order.user?.name || "Unknown User"}</p>
                                                <p className="text-xs text-zinc-500">{order.user?.email || "No email"}</p>
                                            </td>
                                            <td className="px-6 py-4 font-medium">{currencySymbol}{order.total.toFixed(2)}</td>
                                            <td className="px-6 py-4">
                                                {order.deliveryPartner ? (
                                                    <div className="flex items-center gap-2">
                                                        <div className="size-6 rounded-full bg-app-green flex-center">
                                                            <span className="text-white text-[10px] font-semibold">{order.deliveryPartner.name?.charAt(0)}</span>
                                                        </div>
                                                        <div>
                                                            <p className="text-xs font-medium text-zinc-900">{order.deliveryPartner.name}</p>
                                                            <p className="text-[10px] text-zinc-500">{order.deliveryPartner.phone}</p>
                                                        </div>
                                                    </div>
                                                ) : isFinal ? (
                                                    <span className="text-xs text-zinc-400">—</span>
                                                ) : (
                                                    <button onClick={() => { setAssignModal(order._id); setSelectedPartner(""); }} className="px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1">
                                                        <TruckIcon className="size-3" /> Assign
                                                    </button>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <select
                                                    value={order.status}
                                                    disabled={isFinal || updatingId === order._id}
                                                    onChange={(e) => handleStatusChange(order._id, e.target.value)}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-r-8 border-transparent outline-none cursor-pointer leading-tight disabled:cursor-not-allowed disabled:opacity-70 ${STATUS_COLORS[order.status] || "bg-zinc-100 text-zinc-800"}`}
                                                >
                                                    {STATUS_OPTIONS.map((s) => (<option key={s} value={s}>{s}</option>))}
                                                </select>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Assign Modal */}
            {assignModal && (
                <>
                    <div className="fixed inset-0 bg-app-cream/80 backdrop-blur z-50" onClick={() => setAssignModal(null)} />
                    <div className="fixed inset-0 z-50 flex-center p-4">
                        <div className="bg-white rounded-2xl p-6 w-full max-w-sm animate-fade-in">
                            <h3 className="text-lg font-semibold text-app-green mb-4">Assign Delivery Partner</h3>
                            {partners.length === 0 ? (
                                <p className="text-sm text-zinc-500 mb-4">No active delivery partners. Please onboard a partner first.</p>
                            ) : (
                                <div className="space-y-2 mb-5 max-h-60 overflow-y-auto">
                                    {partners.map((p) => (
                                        <label key={p._id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${selectedPartner === p._id ? "border-app-green bg-app-green/5" : "border-app-border hover:bg-app-cream"}`}>
                                            <input type="radio" name="partner" value={p._id} checked={selectedPartner === p._id} onChange={() => setSelectedPartner(p._id)} className="text-app-green" />
                                            <div className="size-8 rounded-full bg-app-green flex-center">
                                                <span className="text-white text-xs font-semibold">{p.name.charAt(0)}</span>
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-zinc-900">{p.name}</p>
                                                <p className="text-xs text-zinc-500 capitalize">{p.vehicleType} • {p.phone}</p>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            )}
                            <div className="flex gap-2">
                                <button onClick={() => setAssignModal(null)} className="flex-1 py-2.5 text-sm font-medium text-zinc-600 bg-zinc-100 rounded-xl hover:bg-zinc-200 transition-colors">Cancel</button>
                                <button onClick={handleAssign} disabled={!selectedPartner || assigning} className="flex-1 py-2.5 text-sm font-medium text-white bg-app-green rounded-xl hover:bg-app-green-light transition-colors disabled:opacity-50">
                                    {assigning ? "Assigning..." : "Assign"}
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </>
    );
}