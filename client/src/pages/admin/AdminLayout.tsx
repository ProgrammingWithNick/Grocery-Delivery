import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { PlusIcon, PackageSearchIcon, ShoppingBagIcon, LogOutIcon, BarChart3Icon, ShieldIcon, Truck } from "lucide-react";
import Navbar from "../../components/Navbar";

const AdminLinkData = [
    { to: "/admin", label: "Dashboard", icon: BarChart3Icon },
    { to: "/admin/products/new", label: "Add Product", icon: PlusIcon },
    { to: "/admin/products", label: "Products", icon: PackageSearchIcon },
    { to: "/admin/orders", label: "Orders", icon: ShoppingBagIcon },
    { to: "/admin/delivery-partners", label: "Delivery Partners", icon: Truck },
    { to: "/", label: "Exit", icon: LogOutIcon },
]

export default function AdminLayout() {
    const { pathname } = useLocation();
    const mobileNavRef = useRef<HTMLElement>(null);

    // phone: keep the current page's button visible in the swipe bar
    useEffect(() => {
        const active = mobileNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
        active?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }, [pathname]);

    return (
        // phone: the page scrolls normally. computer: fixed height, only the content scrolls
        <div className="min-h-screen lg:h-screen lg:overflow-hidden">
            <div className="max-lg:hidden">
                <Navbar />
            </div>

            {/* PHONE: sticky menu bar you can swipe sideways */}
            <div className="lg:hidden sticky top-0 z-40 bg-white border-b border-app-border">
                <div className="flex items-center gap-2 px-4 pt-3 text-app-green font-semibold">
                    <ShieldIcon className="size-5 text-green-900" /> Admin Panel
                </div>
                <nav ref={mobileNavRef} className="flex gap-2 overflow-x-auto no-scrollbar px-4 py-3">
                    {AdminLinkData.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            end={true}
                            className={({ isActive }) => `shrink-0 whitespace-nowrap flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${isActive
                                ? "bg-app-green text-white"
                                : "bg-zinc-100 text-zinc-600 hover:bg-orange-50"
                                }`}
                        >
                            <link.icon className="size-4" /> {link.label}
                        </NavLink>
                    ))}
                </nav>
            </div>

            <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-8 lg:h-[calc(100vh-4rem)] animate-fade-in">
                {/* COMPUTER: sidebar */}
                <aside className="hidden lg:block w-64 shrink-0 h-fit bg-white rounded-2xl p-4 border border-app-border">
                    <div className="pb-4 mb-4 border-b border-app-border">
                        <h2 className="text-lg font-semibold text-app-green flex items-center gap-2 px-2">
                            <ShieldIcon className="size-5 text-green-900" /> Admin Panel
                        </h2>
                    </div>
                    <nav className="flex flex-col gap-1.5">
                        {AdminLinkData.map((link) => (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                end={true}
                                className={({ isActive }) => `flex items-center gap-3 p-2.5 rounded-md text-sm transition-colors ${isActive
                                    ? "bg-app-green text-white"
                                    : "text-app-text-light hover:bg-orange-50 hover:text-zinc-900"
                                    }`}
                            >
                                <link.icon className="size-4" /> {link.label}
                            </NavLink>
                        ))}
                    </nav>
                </aside>

                <main className="flex-1 min-w-0 lg:overflow-y-auto no-scrollbar pb-20">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}