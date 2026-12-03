"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Plus,
  ChefHat,
  TrendingUp,
} from "lucide-react";
import type { Order, OrderItem } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export function DashboardOverview({
  orders,
  currencySymbol,
}: {
  orders: Order[];
  orderItems?: OrderItem[];
  currencySymbol: string;
}) {
  const router = useRouter();

  const todayMetrics = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();

    const todaysOrders = orders.filter(
      (o) => new Date(o.created_at).getTime() >= startOfToday
    );
    const validToday = todaysOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "rejected"
    );

    return {
      revenue: validToday.reduce((sum, o) => sum + Number(o.grand_total), 0),
      total: todaysOrders.length,
      pending: orders.filter((o) =>
        ["pending", "accepted", "preparing", "ready"].includes(o.status)
      ).length,
      completed: todaysOrders.filter((o) => o.status === "completed").length,
    };
  }, [orders]);

  const recentOrders = orders.slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Dashboard</h1>
          <p className="text-sm text-stone-500">
            Today&apos;s live operations, active orders, and quick shortcuts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Add Food / Combo
          </Link>
          <Link
            href="/admin/kitchen"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            <ChefHat className="h-4 w-4 text-amber-600" />
            Kitchen Display
          </Link>
          <Link
            href="/admin/sales"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            <TrendingUp className="h-4 w-4 text-amber-600" />
            View Sales
          </Link>
        </div>
      </div>

      {/* Today's Operational KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Today&apos;s Revenue
              <IndianRupee className="h-4 w-4 text-amber-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {formatCurrency(todayMetrics.revenue, currencySymbol)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Today&apos;s Orders
              <ShoppingBag className="h-4 w-4 text-stone-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {todayMetrics.total}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Active / Pending Orders
              <Clock className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {todayMetrics.pending}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-stone-500 flex items-center justify-between">
              Completed Today
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {todayMetrics.completed}
            </p>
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
            Manage Live Orders →
          </Link>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-stone-500 py-6 text-center">
              No orders yet.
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
