"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ShoppingBag,
  UtensilsCrossed,
  QrCode,
  ChevronLeft,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "./cart-provider";
import { formatCurrency, cn } from "@/lib/utils";
import type { Restaurant, RestaurantSettings } from "@/types/database";

export function StorefrontHeader({
  restaurant,
  settings,
  isRootHome = false,
}: {
  restaurant: Restaurant;
  settings: RestaurantSettings;
  isRootHome?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { itemCount, subtotal, tableInfo, setTableInfo } = useCart();

  // Sync ?table=<code> from QR code URL if present
  useEffect(() => {
    const tableParam = searchParams.get("table");
    if (!tableParam) return;
    if (
      tableInfo?.tableCode === tableParam ||
      tableInfo?.tableId === tableParam
    ) {
      return;
    }

    fetch(
      `/api/public/verify-table?restaurantId=${encodeURIComponent(
        restaurant.id
      )}&table=${encodeURIComponent(tableParam)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.table) {
          setTableInfo({
            tableId: data.table.id,
            tableCode: data.table.table_code,
            tableNumber: data.table.table_number,
          });
        }
      })
      .catch(() => {
        // Ignore invalid table code
      });
  }, [searchParams, restaurant.id, tableInfo, setTableInfo]);

  const base = `/${restaurant.slug}`;
  const isHome = isRootHome || pathname === base;

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {!isHome && (
            <Link
              href={isRootHome ? "/" : base}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
              aria-label="Back to menu"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
          )}
          <Link
            href={isRootHome ? "/" : base}
            className="flex items-center gap-2.5 min-w-0"
          >
            {restaurant.logo_url ? (
              <img
                src={restaurant.logo_url}
                alt={restaurant.name}
                className="h-9 w-9 rounded-xl object-cover border border-stone-200 shrink-0"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white shrink-0">
                <UtensilsCrossed className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="font-bold text-stone-900 truncate leading-tight">
                {restaurant.name}
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={cn(
                    "font-medium",
                    restaurant.is_open ? "text-emerald-700" : "text-red-600"
                  )}
                >
                  {restaurant.is_open ? "Open Now" : "Closed"}
                </span>
                {tableInfo && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <QrCode className="h-3 w-3" />
                    Table {tableInfo.tableNumber}
                  </span>
                )}
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            href={`${base}/cart`}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 transition-colors"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{itemCount}</span>
            {itemCount > 0 && (
              <span className="hidden sm:inline border-l border-amber-500 pl-2">
                {formatCurrency(subtotal, settings?.currency_symbol || "₹")}
              </span>
            )}
          </Link>

          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors"
          >
            <ShieldCheck className="h-4 w-4 text-amber-600" />
            <span>Admin</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
