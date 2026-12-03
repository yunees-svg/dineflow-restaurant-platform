"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Minus,
  Plus,
  Trash2,
  Edit3,
  ShoppingBag,
  ArrowRight,
} from "lucide-react";
import type {
  CartItem,
  ProductWithDetails,
  Restaurant,
  RestaurantSettings,
} from "@/types/database";
import { useCart } from "@/components/customer/cart-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ProductCustomizer } from "@/components/customer/product-customizer";
import { formatCurrency } from "@/lib/utils";

export function CartView({
  restaurant,
  settings,
  products,
}: {
  restaurant: Restaurant;
  settings: RestaurantSettings;
  products: ProductWithDetails[];
}) {
  const { items, subtotal, orderType, updateQuantity, removeItem, hydrated } =
    useCart();
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);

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
  const estimatedTotal = subtotal + taxAmount + serviceAmount + deliveryFee;

  const editingProduct = editingItem
    ? products.find((p) => p.id === editingItem.productId) ?? null
    : null;

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-stone-500">
        Loading cart...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10">
          <ShoppingBag className="h-12 w-12 text-stone-300 mx-auto" />
          <h1 className="mt-4 text-xl font-bold text-stone-900">
            Your cart is empty
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Add delicious dishes from {restaurant.name} to get started.
          </p>
          <Link
            href={`/${restaurant.slug}/menu`}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Browse Menu
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-stone-900">Your Cart</h1>
        <Link
          href={`/${restaurant.slug}/menu`}
          className="text-sm font-semibold text-amber-700 hover:underline"
        >
          + Add more items
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => {
            const productExists = products.some((p) => p.id === item.productId);
            return (
              <div
                key={item.cartItemKey}
                className="rounded-2xl border border-stone-200 bg-white p-4 flex gap-4"
              >
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="h-20 w-20 rounded-xl object-cover shrink-0 border border-stone-100"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-stone-900">
                        {item.productName}
                      </h3>
                      {item.variantName && (
                        <p className="text-xs text-stone-600 mt-0.5">
                          Variant: {item.variantName} (
                          {item.variantPriceDelta >= 0 ? "+" : ""}
                          {formatCurrency(item.variantPriceDelta, currency)})
                        </p>
                      )}
                      {item.modifiers.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-xs text-stone-600">
                          {item.modifiers.map((m) => (
                            <li key={m.optionId}>
                              • {m.groupName}: {m.optionName}
                              {m.priceDelta > 0 &&
                                ` (+${formatCurrency(m.priceDelta, currency)})`}
                            </li>
                          ))}
                        </ul>
                      )}
                      {item.specialInstructions && (
                        <p className="mt-1 text-xs italic text-amber-800">
                          Note: &ldquo;{item.specialInstructions}&rdquo;
                        </p>
                      )}
                    </div>
                    <p className="font-bold text-stone-900 shrink-0">
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-lg border border-stone-200">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.cartItemKey, item.quantity - 1)
                          }
                          className="p-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.cartItemKey, item.quantity + 1)
                          }
                          className="p-1.5 text-stone-600 hover:text-stone-900 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {productExists && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingItem(item)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.cartItemKey)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 sticky top-24 space-y-4">
            <h2 className="font-bold text-lg text-stone-900">Bill Summary</h2>
            <div className="space-y-2 text-sm text-stone-600">
              <div className="flex justify-between">
                <span>Item Subtotal</span>
                <span className="font-medium text-stone-900">
                  {formatCurrency(subtotal, currency)}
                </span>
              </div>
              {taxRate > 0 && (
                <div className="flex justify-between">
                  <span>Taxes ({taxRate}%)</span>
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
                  <span>Delivery Fee</span>
                  <span>{formatCurrency(deliveryFee, currency)}</span>
                </div>
              )}
              <div className="border-t border-stone-200 pt-2 flex justify-between text-base font-bold text-stone-900">
                <span>Estimated Total</span>
                <span>{formatCurrency(estimatedTotal, currency)}</span>
              </div>
            </div>

            <Link
              href={`/${restaurant.slug}/checkout`}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-700 shadow-sm"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Edit Customization Modal */}
      <Dialog
        open={Boolean(editingItem && editingProduct)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        {editingItem && editingProduct && (
          <>
            <DialogHeader onClose={() => setEditingItem(null)}>
              <DialogTitle>Edit Customizations</DialogTitle>
            </DialogHeader>
            <ProductCustomizer
              product={editingProduct}
              currencySymbol={currency}
              editingCartItem={editingItem}
              onComplete={() => setEditingItem(null)}
            />
          </>
        )}
      </Dialog>
    </div>
  );
}
