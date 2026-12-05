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
  ReceiptText,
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
          <h1 className="text-3xl font-extrabold tracking-tight text-[#101E18]">
            Dashboard
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Today&apos;s live operations, active orders, and quick shortcuts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D94E14] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Food / Combo
          </Link>
          <Link
            href="/admin/kitchen"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-[#101E18] hover:bg-stone-50 transition-colors"
          >
            Kitchen Display
          </Link>
          <Link
            href="/admin/sales"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-[#101E18] hover:bg-stone-50 transition-colors"
          >
            View Sales
          </Link>
        </div>
      </div>

      {/* KPI Row: Dark Hero Card + 3 White Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#101E18] text-white p-5 flex flex-col justify-between min-h-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-300">
              Today&apos;s Revenue
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <IndianRupee className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold tracking-tight mt-4">
            {formatCurrency(todayMetrics.revenue, currencySymbol)}
          </p>
        </div>

        <Card className="p-5 flex flex-col justify-between min-h-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Today&apos;s Orders
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-[#101E18] mt-4">
            {todayMetrics.total}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between min-h-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Active / Pending
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-[#101E18] mt-4">
            {todayMetrics.pending}
          </p>
        </Card>

        <Card className="p-5 flex flex-col justify-between min-h-[136px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500">
              Completed Today
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF0E6] text-[#D94E14]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-[#101E18] mt-4">
            {todayMetrics.completed}
          </p>
        </Card>
      </div>

      {/* Bottom 2-Column Section: Recent Orders + Get Started */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#101E18]">
              Recent Orders
            </CardTitle>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-[#D94E14] hover:underline"
            >
              Manage Live Orders →
            </Link>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-stone-300 bg-stone-50 text-stone-400">
                  <ReceiptText className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-bold text-[#101E18]">
                  No orders yet
                </p>
                <p className="mt-1 text-xs text-stone-500 max-w-xs mx-auto">
                  Orders will appear here as soon as guests start ordering.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-stone-100 text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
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
                        className="hover:bg-[#FAF7F2] cursor-pointer transition-colors"
                      >
                        <td className="py-3 pr-4 font-semibold text-[#101E18]">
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
                        <td className="py-3 pr-4 font-semibold text-[#101E18]">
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

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#101E18]">
              Get started
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-stone-100">
            <Link
              href="/admin/products"
              className="flex items-center gap-3 py-3.5 hover:bg-[#FAF7F2] -mx-2 px-2 rounded-xl transition-colors"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF0E6] text-xs font-bold text-[#D94E14] shrink-0">
                1
              </span>
              <span className="text-sm font-medium text-[#101E18]">
                Add food &amp; combos
              </span>
            </Link>
            <Link
              href="/admin/tables"
              className="flex items-center gap-3 py-3.5 hover:bg-[#FAF7F2] -mx-2 px-2 rounded-xl transition-colors"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF0E6] text-xs font-bold text-[#D94E14] shrink-0">
                2
              </span>
              <span className="text-sm font-medium text-[#101E18]">
                Set up tables &amp; QR codes
              </span>
            </Link>
            <Link
              href="/admin/kitchen"
              className="flex items-center gap-3 py-3.5 hover:bg-[#FAF7F2] -mx-2 px-2 rounded-xl transition-colors"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF0E6] text-xs font-bold text-[#D94E14] shrink-0">
                3
              </span>
              <span className="text-sm font-medium text-[#101E18]">
                Open the kitchen display
              </span>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
