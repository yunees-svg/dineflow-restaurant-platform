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
  ExternalLink,
  Menu,
  X,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { MemberRole, Restaurant } from "@/types/database";
import { cn } from "@/lib/utils";

const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/sales", label: "Sales", icon: TrendingUp },
      { href: "/admin/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {
    title: "Menu",
    items: [
      { href: "/admin/products", label: "Food & Combos", icon: UtensilsCrossed },
      { href: "/admin/categories", label: "Categories", icon: FolderTree },
      { href: "/admin/customizations", label: "Customizations", icon: Sliders },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "/admin/orders", label: "Live Orders", icon: ClipboardList },
      { href: "/admin/kitchen", label: "Kitchen Display", icon: ChefHat },
      { href: "/admin/tables", label: "Tables & QR", icon: QrCode },
    ],
  },
  {
    title: "Billing & Store",
    items: [
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
      { href: "/admin/invoices", label: "Invoices", icon: FileText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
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

  const initialLetter = restaurant.name?.trim()?.[0]?.toUpperCase() || "R";

  const navContent = (
    <div className="flex flex-col h-full bg-[#101E18] text-stone-200 lg:rounded-3xl overflow-hidden">
      {/* Restaurant Identity Header */}
      <div className="p-4 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {restaurant.logo_url ? (
            <img
              src={restaurant.logo_url}
              alt={restaurant.name}
              className="h-10 w-10 rounded-xl object-cover shrink-0"
            />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF6B1A] text-white font-bold text-base shrink-0">
              {initialLetter}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-bold text-white text-sm truncate">
              {restaurant.name}
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-medium capitalize text-stone-300">
                {role}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium",
                  restaurant.is_open
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-red-500/15 text-red-400"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    restaurant.is_open ? "bg-emerald-400" : "bg-red-400"
                  )}
                />
                {restaurant.is_open ? "Open" : "Closed"}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-stone-400 hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5 no-scrollbar">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-widest text-stone-500">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-[#FF6B1A] text-white font-semibold shadow-sm"
                      : "text-stone-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer Actions */}
      <div className="p-4 pt-3 border-t border-white/10 space-y-2.5">
        <Link
          href="/"
          className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
        >
          <span>View Food Menu</span>
          <ExternalLink className="h-3.5 w-3.5 text-stone-400" />
        </Link>
        {userEmail && (
          <p className="px-1 text-[11px] text-stone-400 truncate">
            {userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="px-1 text-xs font-semibold text-[#FF6B1A] hover:underline cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF7F2]">
      {/* Desktop Floating Dark Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 p-3 sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 h-full shadow-2xl">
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
          <span className="font-bold text-[#101E18] truncate">
            {restaurant.name}
          </span>
          <Link
            href="/"
            className="p-2 -mr-2 text-stone-600"
            aria-label="View food menu"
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
