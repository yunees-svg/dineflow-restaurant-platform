"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
} from "lucide-react";
import type { Order, OrderItem } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { formatCurrency, formatDateTime, cn } from "@/lib/utils";

type DatePreset = "today" | "yesterday" | "7d" | "30d" | "custom";

export function DashboardOverview({
  orders,
  orderItems,
  currencySymbol,
}: {
  orders: Order[];
  orderItems: Array<OrderItem & { orders?: { created_at: string; status: string } }>;
  currencySymbol: string;
}) {
  const router = useRouter();
  const [preset, setPreset] = useState<DatePreset>("today");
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
      const yStart = new Date(startOfToday.getTime() - 86400000);
      const yEnd = new Date(startOfToday.getTime() - 1);
      return { startDate: yStart, endDate: yEnd };
    }
    if (preset === "7d") {
      const s = new Date(startOfToday.getTime() - 6 * 86400000);
      return { startDate: s, endDate: endOfToday };
    }
    if (preset === "30d") {
      const s = new Date(startOfToday.getTime() - 29 * 86400000);
      return { startDate: s, endDate: endOfToday };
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
    const nonCancelled = filteredOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "rejected"
    );
    const revenue = nonCancelled.reduce(
      (sum, o) => sum + Number(o.grand_total),
      0
    );
    const pending = filteredOrders.filter((o) =>
      ["pending", "accepted", "preparing", "ready"].includes(o.status)
    ).length;
    const completed = filteredOrders.filter(
      (o) => o.status === "completed"
    ).length;
    const cancelled = filteredOrders.filter(
      (o) => o.status === "cancelled" || o.status === "rejected"
    ).length;
    const avgOrderValue =
      nonCancelled.length > 0 ? revenue / nonCancelled.length : 0;

    return {
      revenue,
      total: filteredOrders.length,
      pending,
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
    const orderIdSet = new Set(
      filteredOrders
        .filter((o) => o.status !== "cancelled" && o.status !== "rejected")
        .map((o) => o.id)
    );

    for (const item of orderItems) {
      if (!orderIdSet.has(item.order_id)) continue;
      const key = item.product_name_snapshot;
      const prev = map.get(key) ?? { name: key, qty: 0, revenue: 0 };
      prev.qty += item.quantity;
      prev.revenue += Number(item.line_total);
      map.set(key, prev);
    }

    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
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

  const recentOrders = filteredOrders.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Dashboard</h1>
          <p className="text-sm text-stone-500">
            Real-time overview of sales, orders, and top products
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

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Revenue
              <IndianRupee className="h-4 w-4 text-amber-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">
              {formatCurrency(metrics.revenue, currencySymbol)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Total Orders
              <ShoppingBag className="h-4 w-4 text-stone-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">{metrics.total}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Active / Pending
              <Clock className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">{metrics.pending}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Completed
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">
              {metrics.completed}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Cancelled
              <XCircle className="h-4 w-4 text-red-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">
              {metrics.cancelled}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Avg Order Value
              <TrendingUp className="h-4 w-4 text-sky-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-stone-900">
              {formatCurrency(metrics.avgOrderValue, currencySymbol)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sales Chart & Best Sellers */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Sales Trend</CardTitle>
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
            <CardTitle>Best-Selling Products</CardTitle>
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

      {/* Recent Orders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Orders</CardTitle>
          <Link
            href="/admin/orders"
            className="text-xs font-semibold text-amber-700 hover:underline"
          >
            View All Orders →
          </Link>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-stone-500 py-6 text-center">
              No orders in this date range.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase">
                    <th className="py-2.5 pr-4">Order</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {recentOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => router.push("/admin/orders")}
                      className="hover:bg-stone-50 cursor-pointer"
                    >
                      <td className="py-3 pr-4 font-semibold text-stone-900">
                        #{order.order_number}
                      </td>
                      <td className="py-3 pr-4 text-stone-700">
                        {order.customer_name}
                      </td>
                      <td className="py-3 pr-4 capitalize text-stone-600">
                        {order.order_type.replace("_", " ")}
                        {order.table_number_snapshot
                          ? ` (T-${order.table_number_snapshot})`
                          : ""}
                      </td>
                      <td className="py-3 pr-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-3 pr-4 font-semibold text-stone-900">
                        {formatCurrency(order.grand_total, currencySymbol)}
                      </td>
                      <td className="py-3 text-xs text-stone-500">
                        {formatDateTime(order.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
