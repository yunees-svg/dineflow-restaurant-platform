"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  ChefHat,
  FolderTree,
  UtensilsCrossed,
  Sliders,
  QrCode,
  CreditCard,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MemberRole, Restaurant } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/sales", label: "Sales", icon: TrendingUp },
  { href: "/admin/products", label: "Food & Combos", icon: UtensilsCrossed },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/orders", label: "Live Orders", icon: ClipboardList },
  { href: "/admin/kitchen", label: "Kitchen Display", icon: ChefHat },
  { href: "/admin/tables", label: "Tables & QR", icon: QrCode },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/invoices", label: "Invoices", icon: FileText },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/customizations", label: "Customizations", icon: Sliders },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  restaurant,
  role,
  userEmail,
  children,
}: {
  restaurant: Restaurant;
  role: MemberRole;
  userEmail?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-stone-200 flex items-center justify-between">
        <div className="min-w-0">
          <p className="font-bold text-stone-900 truncate">{restaurant.name}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="secondary" className="capitalize text-[10px]">
              {role}
            </Badge>
            <span
              className={cn(
                "text-[11px] font-medium",
                restaurant.is_open ? "text-emerald-700" : "text-red-600"
              )}
            >
              {restaurant.is_open ? "Open" : "Closed"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-stone-700 hover:bg-stone-100 hover:text-stone-900"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-stone-200 space-y-2">
        <Link
          href="/"
          className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
        >
          <span>View Food Menu</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        {userEmail && (
          <p className="px-2 text-[11px] text-stone-500 truncate">
            {userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-stone-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-stone-200 bg-white sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden h-14 border-b border-stone-200 bg-white px-4 flex items-center justify-between sticky top-0 z-30 no-print">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 rounded-lg text-stone-700 hover:bg-stone-100"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-stone-900 truncate">
            {restaurant.name}
          </span>
          <Link
            href={`/${restaurant.slug}`}
            target="_blank"
            className="p-2 -mr-2 text-stone-600"
            aria-label="View storefront"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
