"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  CheckCircle2,
  XCircle,
  BarChart3,
} from "lucide-react";
import type { Order, OrderItem } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, cn } from "@/lib/utils";

type DatePreset = "today" | "yesterday" | "7d" | "30d" | "custom";

export function SalesOverview({
  orders,
  orderItems,
  currencySymbol,
}: {
  orders: Order[];
  orderItems: OrderItem[];
  currencySymbol: string;
}) {
  const [preset, setPreset] = useState<DatePreset>("7d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const { startDate, endDate } = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    const endOfToday = new Date(startOfToday.getTime() + 86400000 - 1);

    if (preset === "today") {
      return { startDate: startOfToday, endDate: endOfToday };
    }
    if (preset === "yesterday") {
      return {
        startDate: new Date(startOfToday.getTime() - 86400000),
        endDate: new Date(startOfToday.getTime() - 1),
      };
    }
    if (preset === "7d") {
      return {
        startDate: new Date(startOfToday.getTime() - 6 * 86400000),
        endDate: endOfToday,
      };
    }
    if (preset === "30d") {
      return {
        startDate: new Date(startOfToday.getTime() - 29 * 86400000),
        endDate: endOfToday,
      };
    }
    return {
      startDate: customStart ? new Date(`${customStart}T00:00:00`) : new Date(0),
      endDate: customEnd ? new Date(`${customEnd}T23:59:59`) : endOfToday,
    };
  }, [preset, customStart, customEnd]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= startDate.getTime() && t <= endDate.getTime();
    });
  }, [orders, startDate, endDate]);

  const metrics = useMemo(() => {
    const valid = filteredOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "rejected"
    );
    const revenue = valid.reduce((sum, o) => sum + Number(o.grand_total), 0);
    const completed = filteredOrders.filter(
      (o) => o.status === "completed"
    ).length;
    const cancelled = filteredOrders.filter(
      (o) => o.status === "cancelled" || o.status === "rejected"
    ).length;
    const avgOrderValue = valid.length > 0 ? revenue / valid.length : 0;

    return {
      revenue,
      total: filteredOrders.length,
      completed,
      cancelled,
      avgOrderValue,
    };
  }, [filteredOrders]);

  const bestSelling = useMemo(() => {
    const map = new Map<
      string,
      { name: string; qty: number; revenue: number }
    >();
    const validOrderIds = new Set(
      filteredOrders
        .filter((o) => o.status !== "cancelled" && o.status !== "rejected")
        .map((o) => o.id)
    );

    for (const item of orderItems) {
      if (!validOrderIds.has(item.order_id)) continue;
      const key = item.product_name_snapshot;
      const prev = map.get(key) ?? { name: key, qty: 0, revenue: 0 };
      prev.qty += item.quantity;
      prev.revenue += Number(item.line_total);
      map.set(key, prev);
    }

    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [orderItems, filteredOrders]);

  const salesByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of filteredOrders) {
      if (o.status === "cancelled" || o.status === "rejected") continue;
      const dayKey = new Date(o.created_at).toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      });
      map.set(dayKey, (map.get(dayKey) ?? 0) + Number(o.grand_total));
    }
    const entries = Array.from(map.entries());
    const maxVal = Math.max(...entries.map((e) => e[1]), 1);
    return entries.map(([label, value]) => ({
      label,
      value,
      pct: Math.round((value / maxVal) * 100),
    }));
  }, [filteredOrders]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Sales</h1>
          <p className="text-sm text-stone-500">
            Revenue trends, average order value, and best-selling food items
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "today", label: "Today" },
              { key: "yesterday", label: "Yesterday" },
              { key: "7d", label: "Last 7 Days" },
              { key: "30d", label: "Last 30 Days" },
              { key: "custom", label: "Custom" },
            ] as const
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreset(p.key)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer",
                preset === p.key
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
              )}
            >
              {p.label}
            </button>
          ))}
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
          >
            <BarChart3 className="h-3.5 w-3.5 text-amber-600" />
            Detailed Reports
          </Link>
        </div>
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-stone-600">From:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-stone-600">To:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl bg-[#101E18] text-white p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-300">
              Total Revenue
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold tracking-tight mt-3">
            {formatCurrency(metrics.revenue, currencySymbol)}
          </p>
        </div>

        <Card className="p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Avg Order Value
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#101E18] mt-3">
            {formatCurrency(metrics.avgOrderValue, currencySymbol)}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Total Orders
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#101E18] mt-3">
            {metrics.total}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Completed
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#101E18] mt-3">
            {metrics.completed}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Cancelled
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <XCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-[#101E18] mt-3">
            {metrics.cancelled}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Daily Sales Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {salesByDay.length === 0 ? (
              <p className="text-sm text-stone-500 py-8 text-center">
                No sales data for the selected period.
              </p>
            ) : (
              <div className="space-y-3">
                {salesByDay.map((d) => (
                  <div key={d.label} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-stone-700">
                      <span>{d.label}</span>
                      <span>{formatCurrency(d.value, currencySymbol)}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-600"
                        style={{ width: `${Math.max(4, d.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Best-Selling Items</CardTitle>
          </CardHeader>
          <CardContent>
            {bestSelling.length === 0 ? (
              <p className="text-sm text-stone-500 py-8 text-center">
                No product sales yet.
              </p>
            ) : (
              <div className="space-y-3">
                {bestSelling.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-sm border-b border-stone-100 pb-2 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-stone-900 truncate">
                        {idx + 1}. {item.name}
                      </p>
                      <p className="text-xs text-stone-500">
                        {item.qty} sold
                      </p>
                    </div>
                    <span className="font-semibold text-stone-900 shrink-0">
                      {formatCurrency(item.revenue, currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
