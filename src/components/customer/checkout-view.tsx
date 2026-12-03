"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Utensils,
  ShoppingBag,
  Truck,
  QrCode,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type {
  OrderType,
  PaymentMethod,
  Restaurant,
  RestaurantSettings,
  RestaurantTable,
} from "@/types/database";
import { useCart } from "@/components/customer/cart-provider";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, cn } from "@/lib/utils";

export function CheckoutView({
  restaurant,
  settings,
  tables,
}: {
  restaurant: Restaurant;
  settings: RestaurantSettings;
  tables: RestaurantTable[];
}) {
  const router = useRouter();
  const {
    items,
    subtotal,
    orderType,
    setOrderType,
    tableInfo,
    setTableInfo,
    clearCart,
    hydrated,
  } = useCart();
  const { toast } = useToast();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    orderType === "delivery" ? "cash_on_delivery" : "pay_at_counter"
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  const currency = settings?.currency_symbol || "₹";
  const taxRate = Number(settings?.tax_rate_percent || 0);
  const serviceRate =
    orderType === "dine_in"
      ? Number(settings?.service_charge_percent || 0)
      : 0;
  const deliveryFee =
    orderType === "delivery" ? Number(settings?.delivery_charge || 0) : 0;

  const taxAmount = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const serviceAmount =
    Math.round(subtotal * (serviceRate / 100) * 100) / 100;
  const grandTotal = subtotal + taxAmount + serviceAmount + deliveryFee;

  const handleOrderTypeChange = (nextType: OrderType) => {
    setOrderType(nextType);
    if (nextType === "delivery") {
      setPaymentMethod("cash_on_delivery");
    } else {
      setPaymentMethod("pay_at_counter");
    }
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-stone-500">
        Loading checkout...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-stone-200 bg-white p-10">
          <h1 className="text-xl font-bold text-stone-900">
            Your cart is empty
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Add items to your cart before checking out.
          </p>
          <Link
            href={`/${restaurant.slug}/menu`}
            className="mt-5 inline-flex rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Go to Menu
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurant_id: restaurant.id,
          idempotency_key: idempotencyKey,
          order_type: orderType,
          payment_method: paymentMethod,
          table_id: orderType === "dine_in" ? tableInfo?.tableId ?? null : null,
          table_code:
            orderType === "dine_in" ? tableInfo?.tableCode ?? null : null,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail || null,
          delivery_address:
            orderType === "delivery" ? deliveryAddress : null,
          special_instructions: specialInstructions || null,
          items: items.map((item) => ({
            product_id: item.productId,
            variant_id: item.variantId,
            modifier_option_ids: item.modifiers.map((m) => m.optionId),
            quantity: item.quantity,
            special_instructions: item.specialInstructions || null,
          })),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to place order");
      }

      clearCart();
      toast({
        title: "Order placed!",
        description: `Order #${result.order_number} has been sent to the kitchen.`,
        type: "success",
      });
      router.push(`/${restaurant.slug}/orders/${result.order_id}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to place order";
      setErrorMessage(msg);
      toast({ title: "Checkout failed", description: msg, type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-stone-900 mb-6">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Order Type */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
            <h2 className="font-bold text-stone-900">1. Order Type</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {settings.dine_in_enabled && (
                <button
                  type="button"
                  onClick={() => handleOrderTypeChange("dine_in")}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-left cursor-pointer",
                    orderType === "dine_in"
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-stone-200 hover:bg-stone-50"
                  )}
                >
                  <Utensils className="h-5 w-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-stone-900">
                      Dine-in
                    </p>
                    <p className="text-xs text-stone-500">Served at table</p>
                  </div>
                </button>
              )}
              {settings.takeaway_enabled && (
                <button
                  type="button"
                  onClick={() => handleOrderTypeChange("takeaway")}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-left cursor-pointer",
                    orderType === "takeaway"
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-stone-200 hover:bg-stone-50"
                  )}
                >
                  <ShoppingBag className="h-5 w-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-stone-900">
                      Takeaway
                    </p>
                    <p className="text-xs text-stone-500">Pick up at counter</p>
                  </div>
                </button>
              )}
              {settings.delivery_enabled && (
                <button
                  type="button"
                  onClick={() => handleOrderTypeChange("delivery")}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-left cursor-pointer",
                    orderType === "delivery"
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-stone-200 hover:bg-stone-50"
                  )}
                >
                  <Truck className="h-5 w-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-stone-900">
                      Delivery
                    </p>
                    <p className="text-xs text-stone-500">To your address</p>
                  </div>
                </button>
              )}
            </div>

            {orderType === "dine_in" && (
              <div className="pt-2">
                {tableInfo ? (
                  <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 font-semibold text-amber-900">
                      <QrCode className="h-4 w-4" />
                      Table {tableInfo.tableNumber} selected
                    </span>
                    {tables.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTableInfo(null)}
                        className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                      >
                        Change Table
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="table-select">Select Table</Label>
                    <select
                      id="table-select"
                      required
                      value=""
                      onChange={(e) => {
                        const found = tables.find(
                          (t) => t.id === e.target.value
                        );
                        if (found) {
                          setTableInfo({
                            tableId: found.id,
                            tableCode: found.table_code,
                            tableNumber: found.table_number,
                          });
                        }
                      }}
                      className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
                    >
                      <option value="">-- Choose your table --</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          Table {t.table_number} (Seats {t.capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Customer Details */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
            <h2 className="font-bold text-stone-900">2. Your Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="customer-name">Full Name *</Label>
                <Input
                  id="customer-name"
                  required
                  placeholder="Enter your name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customer-phone">Phone Number *</Label>
                <Input
                  id="customer-phone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customer-email">Email (Optional)</Label>
              <Input
                id="customer-email"
                type="email"
                placeholder="you@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
              />
            </div>
            {orderType === "delivery" && (
              <div className="space-y-1.5">
                <Label htmlFor="delivery-address">Delivery Address *</Label>
                <Textarea
                  id="delivery-address"
                  required
                  placeholder="House/Flat no., street, landmark..."
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="order-notes">Order Instructions (Optional)</Label>
              <Textarea
                id="order-notes"
                placeholder={
                  orderType === "takeaway"
                    ? "Pickup time or packaging notes..."
                    : "Any special requests for your order..."
                }
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
              />
            </div>
          </div>

          {/* Payment Method (Non-gateway) */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
            <h2 className="font-bold text-stone-900">3. Payment Method</h2>
            <p className="text-xs text-stone-500">
              Online payments are not enabled in this release. Pay directly at
              the counter or on delivery.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3.5 cursor-pointer",
                  paymentMethod === "pay_at_counter"
                    ? "border-amber-600 bg-amber-50/70"
                    : "border-stone-200"
                )}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="pay_at_counter"
                  checked={paymentMethod === "pay_at_counter"}
                  onChange={() => setPaymentMethod("pay_at_counter")}
                  className="accent-amber-600"
                />
                <div>
                  <p className="text-sm font-semibold text-stone-900">
                    Pay at Counter
                  </p>
                  <p className="text-xs text-stone-500">
                    Cash, Card, or UPI at the restaurant desk
                  </p>
                </div>
              </label>

              {orderType === "delivery" && (
                <label
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 cursor-pointer",
                    paymentMethod === "cash_on_delivery"
                      ? "border-amber-600 bg-amber-50/70"
                      : "border-stone-200"
                  )}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    value="cash_on_delivery"
                    checked={paymentMethod === "cash_on_delivery"}
                    onChange={() => setPaymentMethod("cash_on_delivery")}
                    className="accent-amber-600"
                  />
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      Cash on Delivery
                    </p>
                    <p className="text-xs text-stone-500">
                      Pay when your order arrives
                    </p>
                  </div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 sticky top-24 space-y-4">
            <h2 className="font-bold text-lg text-stone-900">Order Summary</h2>
            <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
              {items.map((item) => (
                <div key={item.cartItemKey} className="py-2.5 text-sm">
                  <div className="flex justify-between font-medium text-stone-900">
                    <span>
                      {item.quantity} × {item.productName}
                    </span>
                    <span>
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </span>
                  </div>
                  {(item.variantName || item.modifiers.length > 0) && (
                    <p className="text-xs text-stone-500 mt-0.5">
                      {[
                        item.variantName,
                        ...item.modifiers.map((m) => m.optionName),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-stone-200 pt-3 text-sm text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal, currency)}</span>
              </div>
              {taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Tax ({taxRate}%)</span>
                  <span>{formatCurrency(taxAmount, currency)}</span>
                </div>
              )}
              {serviceAmount > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge ({serviceRate}%)</span>
                  <span>{formatCurrency(serviceAmount, currency)}</span>
                </div>
              )}
              {deliveryFee > 0 && (
                <div className="flex justify-between">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(deliveryFee, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                <span>Grand Total</span>
                <span>{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            {errorMessage && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={submitting || !restaurant.is_open}
              className="w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Placing Order...
                </>
              ) : !restaurant.is_open ? (
                "Restaurant Closed"
              ) : (
                `Place Order • ${formatCurrency(grandTotal, currency)}`
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
