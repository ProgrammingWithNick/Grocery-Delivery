import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { LogOutIcon, Loader2Icon, TruckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { DeliveryPartner } from "../../types";
import partnerApi, { PARTNER_TOKEN_KEY } from "../../lib/partnerApi";

export default function DeliveryLayout() {
    const navigate = useNavigate();
    const hasToken = Boolean(localStorage.getItem(PARTNER_TOKEN_KEY));
    const [partner, setPartner] = useState<DeliveryPartner | null>(null);

    // ask the backend who is logged in (an expired token is sent to the login page by partnerApi)
    useEffect(() => {
        if (!hasToken) return;

        let cancelled = false;
        partnerApi
            .get("/delivery/me")
            .then(({ data }) => {
                if (!cancelled) setPartner(data as DeliveryPartner);
            })
            .catch(() => {
                // 401 and 403 are handled by partnerApi
            });

        return () => {
            cancelled = true;
        };
    }, [hasToken]);

    const handleLogout = () => {
        localStorage.removeItem(PARTNER_TOKEN_KEY);
        navigate("/delivery/login", { replace: true });
    };

    if (!hasToken) return <Navigate to="/delivery/login" replace />;

    if (!partner) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2Icon className="size-8 animate-spin text-app-green" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-app-cream">
            {/* Top Bar */}
            <header className="bg-white border-b border-app-border sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <TruckIcon className="size-6 text-app-green" />
                        <span className="text-lg font-semibold text-app-green">FreshKart Delivery</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-zinc-600">{partner.name}</span>
                        <button onClick={handleLogout} aria-label="Log out" className="p-2 text-zinc-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                            <LogOutIcon className="size-4" />
                        </button>
                    </div>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
                <main className="flex-1 min-w-0">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}