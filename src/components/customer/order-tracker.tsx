"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  XCircle,
  RefreshCw,
} from "lucide-react";
import type { OrderWithDetails, OrderStatus } from "@/types/database";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDateTime } from "@/lib/utils";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "pending", label: "Order Placed" },
  { key: "accepted", label: "Accepted" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Completed" },
];

export function OrderTracker({
  initialOrder,
  restaurantSlug,
  restaurantName,
  currencySymbol,
}: {
  initialOrder: OrderWithDetails;
  restaurantSlug: string;
  restaurantName: string;
  currencySymbol: string;
}) {
  const [order, setOrder] = useState<OrderWithDetails>(initialOrder);
  const [refreshing, setRefreshing] = useState(false);

  const refreshOrder = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/public/orders/${order.id}?restaurantId=${encodeURIComponent(
          order.restaurant_id
        )}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setOrder(data.order);
        }
      }
    } catch {
      // Ignore transient network errors during poll
    } finally {
      setRefreshing(false);
    }
  }, [order.id, order.restaurant_id]);

  useEffect(() => {
    if (["completed", "cancelled", "rejected"].includes(order.status)) return;
    const interval = setInterval(refreshOrder, 10000);
    return () => clearInterval(interval);
  }, [order.status, refreshOrder]);

  const isTerminalNegative =
    order.status === "rejected" || order.status === "cancelled";
  const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 space-y-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              {isTerminalNegative ? (
                <XCircle className="h-6 w-6 text-red-600" />
              ) : order.status === "completed" ? (
                <PackageCheck className="h-6 w-6 text-emerald-600" />
              ) : order.status === "preparing" ? (
                <ChefHat className="h-6 w-6 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              )}
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900">
                Order #{order.order_number}
              </h1>
            </div>
            <p className="mt-1 text-sm text-stone-600">
              {restaurantName} • Placed {formatDateTime(order.created_at)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.payment_status} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshOrder}
              disabled={refreshing}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </div>

        {/* Status Progress Bar */}
        {isTerminalNegative ? (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-semibold capitalize">Order {order.status}</p>
            {order.rejection_reason && (
              <p className="mt-1 text-xs">Reason: {order.rejection_reason}</p>
            )}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-5 gap-2">
            {STEPS.map((step, idx) => {
              const active = idx <= currentStepIdx;
              return (
                <div key={step.key} className="text-center">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      active ? "bg-amber-600" : "bg-stone-200"
                    }`}
                  />
                  <p
                    className={`mt-2 text-[11px] sm:text-xs font-medium ${
                      active ? "text-stone-900" : "text-stone-400"
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Order Metadata */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2 text-sm">
          <h2 className="font-bold text-stone-900">Order Details</h2>
          <p className="text-stone-600">
            Type:{" "}
            <span className="font-medium text-stone-900 capitalize">
              {order.order_type.replace("_", " ")}
            </span>
          </p>
          {order.table_number_snapshot && (
            <p className="text-stone-600">
              Table:{" "}
              <span className="font-medium text-stone-900">
                Table {order.table_number_snapshot}
              </span>
            </p>
          )}
          <p className="text-stone-600">
            Customer:{" "}
            <span className="font-medium text-stone-900">
              {order.customer_name} ({order.customer_phone})
            </span>
          </p>
          {order.delivery_address && (
            <p className="text-stone-600">
              Address:{" "}
              <span className="font-medium text-stone-900">
                {order.delivery_address}
              </span>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2 text-sm">
          <h2 className="font-bold text-stone-900">Payment Summary</h2>
          <p className="text-stone-600">
            Method:{" "}
            <span className="font-medium text-stone-900 capitalize">
              {order.payment_method.replace(/_/g, " ")}
            </span>
          </p>
          <p className="text-stone-600">
            Status:{" "}
            <span className="font-medium text-stone-900 capitalize">
              {order.payment_status}
            </span>
          </p>
          <p className="text-stone-600 pt-1">
            Total Amount:{" "}
            <span className="text-base font-bold text-stone-900">
              {formatCurrency(order.grand_total, currencySymbol)}
            </span>
          </p>
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <h2 className="font-bold text-stone-900 mb-4">Ordered Items</h2>
        <div className="divide-y divide-stone-100">
          {order.order_items.map((item) => (
            <div key={item.id} className="py-3 flex justify-between gap-4">
              <div>
                <p className="font-medium text-stone-900">
                  {item.quantity} × {item.product_name_snapshot}
                  {item.variant_name_snapshot && (
                    <span className="text-stone-500 font-normal">
                      {" "}
                      ({item.variant_name_snapshot})
                    </span>
                  )}
                </p>
                {item.order_item_modifiers &&
                  item.order_item_modifiers.length > 0 && (
                    <p className="text-xs text-stone-500 mt-0.5">
                      {item.order_item_modifiers
                        .map((m) => `${m.group_name_snapshot}: ${m.option_name_snapshot}`)
                        .join(" • ")}
                    </p>
                  )}
                {item.special_instructions && (
                  <p className="text-xs italic text-amber-800 mt-0.5">
                    Note: {item.special_instructions}
                  </p>
                )}
              </div>
              <p className="font-semibold text-stone-900 shrink-0">
                {formatCurrency(item.line_total, currencySymbol)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-stone-200 pt-3 space-y-1.5 text-sm text-stone-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal, currencySymbol)}</span>
          </div>
          {Number(order.tax_amount) > 0 && (
            <div className="flex justify-between">
              <span>Tax</span>
              <span>{formatCurrency(order.tax_amount, currencySymbol)}</span>
            </div>
          )}
          {Number(order.service_charge_amount) > 0 && (
            <div className="flex justify-between">
              <span>Service Charge</span>
              <span>
                {formatCurrency(order.service_charge_amount, currencySymbol)}
              </span>
            </div>
          )}
          {Number(order.delivery_charge_amount) > 0 && (
            <div className="flex justify-between">
              <span>Delivery Charge</span>
              <span>
                {formatCurrency(order.delivery_charge_amount, currencySymbol)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
            <span>Grand Total</span>
            <span>{formatCurrency(order.grand_total, currencySymbol)}</span>
          </div>
        </div>
      </div>

      {/* Status History */}
      {order.order_status_history && order.order_status_history.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-bold text-stone-900 mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            Order Timeline
          </h2>
          <div className="space-y-2.5 text-sm">
            {order.order_status_history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between text-stone-600"
              >
                <span className="capitalize font-medium text-stone-800">
                  {h.to_status}
                  {h.note ? ` — ${h.note}` : ""}
                </span>
                <span className="text-xs text-stone-400">
                  {formatDateTime(h.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="text-center">
        <Link
          href={`/${restaurantSlug}/menu`}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100"
        >
          Order More Items
        </Link>
      </div>
    </div>
  );
}
