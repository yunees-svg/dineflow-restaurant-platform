"use client";

import { useState, useMemo } from "react";
import { Download } from "lucide-react";
import type { Category, Order, OrderItem, Product } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

export function ReportsDashboard({
  orders,
  orderItems,
  products,
  categories,
  currencySymbol,
}: {
  orders: Order[];
  orderItems: OrderItem[];
  products: Product[];
  categories: Category[];
  currencySymbol: string;
}) {
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date(Date.now() - 30 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const filteredOrders = useMemo(() => {
    const start = new Date(`${fromDate}T00:00:00`).getTime();
    const end = new Date(`${toDate}T23:59:59`).getTime();
    return orders.filter((o) => {
      const t = new Date(o.created_at).getTime();
      return t >= start && t <= end;
    });
  }, [orders, fromDate, toDate]);

  const validOrderIds = useMemo(
    () =>
      new Set(
        filteredOrders
          .filter((o) => o.status !== "cancelled" && o.status !== "rejected")
          .map((o) => o.id)
      ),
    [filteredOrders]
  );

  const productToCategory = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const map = new Map<string, string>();
    for (const p of products) {
      map.set(p.id, catMap.get(p.category_id) ?? "Uncategorized");
    }
    return map;
  }, [products, categories]);

  const productSales = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const item of orderItems) {
      if (!validOrderIds.has(item.order_id)) continue;
      const prev = map.get(item.product_name_snapshot) ?? {
        name: item.product_name_snapshot,
        qty: 0,
        revenue: 0,
      };
      prev.qty += item.quantity;
      prev.revenue += Number(item.line_total);
      map.set(item.product_name_snapshot, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [orderItems, validOrderIds]);

  const categorySales = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const item of orderItems) {
      if (!validOrderIds.has(item.order_id)) continue;
      const catName = item.product_id
        ? productToCategory.get(item.product_id) ?? "Other"
        : "Other";
      const prev = map.get(catName) ?? { name: catName, qty: 0, revenue: 0 };
      prev.qty += item.quantity;
      prev.revenue += Number(item.line_total);
      map.set(catName, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [orderItems, validOrderIds, productToCategory]);

  const paymentMethodSales = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of filteredOrders) {
      if (!validOrderIds.has(o.id)) continue;
      const prev = map.get(o.payment_method) ?? { count: 0, total: 0 };
      prev.count += 1;
      prev.total += Number(o.grand_total);
      map.set(o.payment_method, prev);
    }
    return Array.from(map.entries());
  }, [filteredOrders, validOrderIds]);

  const statusBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of filteredOrders) {
      map.set(o.status, (map.get(o.status) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [filteredOrders]);

  const exportCsv = () => {
    const headers = [
      "Order Number",
      "Date",
      "Order Type",
      "Status",
      "Payment Method",
      "Payment Status",
      "Subtotal",
      "Tax",
      "Service Charge",
      "Delivery Charge",
      "Grand Total",
    ];
    const rows = filteredOrders.map((o) => [
      o.order_number,
      o.created_at,
      o.order_type,
      o.status,
      o.payment_method,
      o.payment_status,
      o.subtotal,
      o.tax_amount,
      o.service_charge_amount,
      o.delivery_charge_amount,
      o.grand_total,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "")}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sales-report-${fromDate}-to-${toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalRevenue = filteredOrders
    .filter((o) => validOrderIds.has(o.id))
    .reduce((sum, o) => sum + Number(o.grand_total), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-stone-500">
            Revenue, product, category, and payment breakdowns
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-sm"
          />
          <span className="text-stone-500 text-sm">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-sm"
          />
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-stone-500">
              Net Revenue ({validOrderIds.size} valid orders)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {formatCurrency(totalRevenue, currencySymbol)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-stone-500">
              Total Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-stone-900">
              {filteredOrders.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-stone-500">
              Cancelled / Rejected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">
              {filteredOrders.length - validOrderIds.size}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Product-wise Sales</CardTitle>
          </CardHeader>
          <CardContent>
            {productSales.length === 0 ? (
              <p className="text-sm text-stone-500">No data</p>
            ) : (
              <div className="divide-y divide-stone-100 text-sm">
                {productSales.slice(0, 15).map((p) => (
                  <div key={p.name} className="py-2 flex justify-between">
                    <span>
                      {p.name}{" "}
                      <span className="text-xs text-stone-400">
                        ({p.qty} qty)
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(p.revenue, currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Category-wise Sales</CardTitle>
          </CardHeader>
          <CardContent>
            {categorySales.length === 0 ? (
              <p className="text-sm text-stone-500">No data</p>
            ) : (
              <div className="divide-y divide-stone-100 text-sm">
                {categorySales.map((c) => (
                  <div key={c.name} className="py-2 flex justify-between">
                    <span>
                      {c.name}{" "}
                      <span className="text-xs text-stone-400">
                        ({c.qty} items)
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(c.revenue, currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment-wise Sales</CardTitle>
          </CardHeader>
          <CardContent>
            {paymentMethodSales.length === 0 ? (
              <p className="text-sm text-stone-500">No data</p>
            ) : (
              <div className="divide-y divide-stone-100 text-sm">
                {paymentMethodSales.map(([method, info]) => (
                  <div key={method} className="py-2 flex justify-between">
                    <span className="capitalize">
                      {method.replace(/_/g, " ")}{" "}
                      <span className="text-xs text-stone-400">
                        ({info.count} orders)
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(info.total, currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {statusBreakdown.length === 0 ? (
              <p className="text-sm text-stone-500">No data</p>
            ) : (
              <div className="divide-y divide-stone-100 text-sm">
                {statusBreakdown.map(([st, count]) => (
                  <div key={st} className="py-2 flex justify-between">
                    <span className="capitalize">{st}</span>
                    <span className="font-semibold">{count}</span>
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
