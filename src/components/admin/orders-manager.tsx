"use client";

import { useState, useEffect, useCallback } from "react";
import { RefreshCw, Check, X, ChefHat, PackageCheck, Ban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OrderStatus, OrderWithDetails } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/shared/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateTime, cn } from "@/lib/utils";

type FilterTab =
  | "all"
  | "new"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export function OrdersManager({
  restaurantId,
  initialOrders,
  currencySymbol,
}: {
  restaurantId: string;
  initialOrders: OrderWithDetails[];
  currencySymbol: string;
}) {
  const [orders, setOrders] = useState<OrderWithDetails[]>(initialOrders);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const reloadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.orders) setOrders(json.orders);
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`admin-orders-${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          reloadOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, reloadOrders]);

  const updateStatus = async (
    orderId: string,
    status: OrderStatus,
    rejectionReason?: string
  ) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, rejection_reason: rejectionReason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Status update failed");

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? json.order : o))
      );
      toast({
        title: `Order #${json.order.order_number} marked ${status}`,
        type: "success",
      });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (filter === "all") return true;
    if (filter === "new") return o.status === "pending" || o.status === "accepted";
    if (filter === "preparing") return o.status === "preparing";
    if (filter === "ready") return o.status === "ready";
    if (filter === "completed") return o.status === "completed";
    if (filter === "cancelled")
      return o.status === "cancelled" || o.status === "rejected";
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Live Orders</h1>
          <p className="text-sm text-stone-500">
            Real-time order queue with server-validated status transitions
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reloadOrders}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { key: "all", label: "All" },
            { key: "new", label: "New" },
            { key: "preparing", label: "Preparing" },
            { key: "ready", label: "Ready" },
            { key: "completed", label: "Completed" },
            { key: "cancelled", label: "Cancelled / Rejected" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap cursor-pointer",
              filter === tab.key
                ? "bg-amber-600 text-white border-amber-600"
                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center text-sm text-stone-500">
          No orders in this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isBusy = busyId === order.id;
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-lg text-stone-900">
                        #{order.order_number}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      <PaymentStatusBadge status={order.payment_status} />
                    </div>
                    <p className="text-sm text-stone-600 mt-1">
                      <span className="font-medium text-stone-900">
                        {order.customer_name}
                      </span>{" "}
                      ({order.customer_phone}) •{" "}
                      <span className="capitalize font-medium">
                        {order.order_type.replace("_", " ")}
                      </span>
                      {order.table_number_snapshot
                        ? ` — Table ${order.table_number_snapshot}`
                        : ""}
                    </p>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {formatDateTime(order.created_at)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-bold text-stone-900">
                      {formatCurrency(order.grand_total, currencySymbol)}
                    </p>
                    <p className="text-xs text-stone-500 capitalize">
                      {order.payment_method.replace(/_/g, " ")}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <div className="rounded-xl bg-stone-50 p-3.5 space-y-1.5 text-sm">
                  {order.order_items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-3">
                      <div>
                        <span className="font-semibold text-stone-900">
                          {item.quantity} × {item.product_name_snapshot}
                        </span>
                        {item.variant_name_snapshot && (
                          <span className="text-stone-500">
                            {" "}
                            ({item.variant_name_snapshot})
                          </span>
                        )}
                        {item.order_item_modifiers &&
                          item.order_item_modifiers.length > 0 && (
                            <p className="text-xs text-stone-500">
                              {item.order_item_modifiers
                                .map((m) => m.option_name_snapshot)
                                .join(", ")}
                            </p>
                          )}
                        {item.special_instructions && (
                          <p className="text-xs italic text-amber-800">
                            Note: {item.special_instructions}
                          </p>
                        )}
                      </div>
                      <span className="font-medium text-stone-800 shrink-0">
                        {formatCurrency(item.line_total, currencySymbol)}
                      </span>
                    </div>
                  ))}
                  {order.special_instructions && (
                    <p className="pt-2 border-t border-stone-200 text-xs italic text-amber-800">
                      Order Note: {order.special_instructions}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {order.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() => updateStatus(order.id, "accepted")}
                      >
                        <Check className="h-4 w-4" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => {
                          const reason = prompt("Reason for rejection (optional):");
                          updateStatus(
                            order.id,
                            "rejected",
                            reason || undefined
                          );
                        }}
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </Button>
                    </>
                  )}
                  {order.status === "accepted" && (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => updateStatus(order.id, "preparing")}
                    >
                      <ChefHat className="h-4 w-4" />
                      Start Preparing
                    </Button>
                  )}
                  {order.status === "preparing" && (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => updateStatus(order.id, "ready")}
                    >
                      <PackageCheck className="h-4 w-4" />
                      Mark Ready
                    </Button>
                  )}
                  {order.status === "ready" && (
                    <Button
                      size="sm"
                      disabled={isBusy}
                      onClick={() => updateStatus(order.id, "completed")}
                    >
                      <Check className="h-4 w-4" />
                      Complete Order
                    </Button>
                  )}
                  {["pending", "accepted", "preparing", "ready"].includes(
                    order.status
                  ) && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      className="text-red-600"
                      onClick={() => {
                        if (confirm(`Cancel order #${order.order_number}?`)) {
                          updateStatus(order.id, "cancelled");
                        }
                      }}
                    >
                      <Ban className="h-4 w-4" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
