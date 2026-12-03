"use client";

import { useState, useEffect, useCallback } from "react";
import { ChefHat, Check, PackageCheck, Printer, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OrderStatus, OrderWithDetails } from "@/types/database";
import { Button } from "@/components/ui/button";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/ui/toast";
import { formatTimeOnly } from "@/lib/utils";

export function KitchenDisplay({
  restaurantId,
  initialOrders,
}: {
  restaurantId: string;
  initialOrders: OrderWithDetails[];
}) {
  const [orders, setOrders] = useState<OrderWithDetails[]>(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.orders) {
          setOrders(
            (json.orders as OrderWithDetails[]).filter((o) =>
              ["pending", "accepted", "preparing", "ready"].includes(o.status)
            )
          );
        }
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`kitchen-orders-${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => reload()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [restaurantId, reload]);

  const advance = async (orderId: string, status: OrderStatus) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await reload();
      toast({ title: `Ticket updated to ${status}`, type: "success" });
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
            <ChefHat className="h-6 w-6 text-amber-600" />
            Kitchen Order Display
          </h1>
          <p className="text-sm text-stone-500">
            Active tickets for preparation ({orders.length} active)
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print KOT Board
          </Button>
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-14 text-center">
          <ChefHat className="h-12 w-12 text-stone-300 mx-auto" />
          <h3 className="mt-3 text-lg font-semibold text-stone-900">
            Kitchen is all caught up
          </h3>
          <p className="text-sm text-stone-500 mt-1">
            New incoming orders will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => {
            const isBusy = busyId === order.id;
            return (
              <div
                key={order.id}
                className="rounded-2xl border-2 border-stone-200 bg-white p-5 flex flex-col justify-between shadow-sm break-inside-avoid"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
                    <div>
                      <span className="text-xl font-extrabold text-stone-900">
                        #{order.order_number}
                      </span>
                      <p className="text-sm font-semibold text-amber-700 capitalize mt-0.5">
                        {order.table_number_snapshot
                          ? `Table ${order.table_number_snapshot}`
                          : order.order_type.replace("_", " ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <OrderStatusBadge status={order.status} />
                      <p className="text-xs text-stone-400 mt-1">
                        {formatTimeOnly(order.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {order.order_items.map((item) => (
                      <div key={item.id} className="text-sm">
                        <p className="font-bold text-stone-900 text-base">
                          {item.quantity} × {item.product_name_snapshot}
                          {item.variant_name_snapshot && (
                            <span className="font-normal text-stone-600">
                              {" "}
                              ({item.variant_name_snapshot})
                            </span>
                          )}
                        </p>
                        {item.order_item_modifiers &&
                          item.order_item_modifiers.length > 0 && (
                            <p className="text-xs text-stone-600 pl-4">
                              +{" "}
                              {item.order_item_modifiers
                                .map((m) => m.option_name_snapshot)
                                .join(", ")}
                            </p>
                          )}
                        {item.special_instructions && (
                          <p className="text-xs font-semibold text-red-700 pl-4 mt-0.5">
                            * {item.special_instructions}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {order.special_instructions && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-900">
                      Order Note: {order.special_instructions}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-stone-100 grid grid-cols-1 gap-2 no-print">
                  {order.status === "pending" && (
                    <Button
                      size="lg"
                      disabled={isBusy}
                      onClick={() => advance(order.id, "accepted")}
                      className="w-full"
                    >
                      <Check className="h-5 w-5" />
                      Accept Ticket
                    </Button>
                  )}
                  {order.status === "accepted" && (
                    <Button
                      size="lg"
                      disabled={isBusy}
                      onClick={() => advance(order.id, "preparing")}
                      className="w-full"
                    >
                      <ChefHat className="h-5 w-5" />
                      Start Preparing
                    </Button>
                  )}
                  {order.status === "preparing" && (
                    <Button
                      size="lg"
                      disabled={isBusy}
                      onClick={() => advance(order.id, "ready")}
                      className="w-full bg-emerald-600 hover:bg-emerald-700"
                    >
                      <PackageCheck className="h-5 w-5" />
                      Mark Ready
                    </Button>
                  )}
                  {order.status === "ready" && (
                    <div className="text-center text-sm font-semibold text-emerald-700 py-2">
                      Ready for Pickup / Serving
                    </div>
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
