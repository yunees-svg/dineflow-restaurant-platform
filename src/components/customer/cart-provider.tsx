"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { CartItem, OrderType } from "@/types/database";
import { buildCartItemKey } from "@/lib/utils";

export interface TableContextInfo {
  tableId: string;
  tableCode: string;
  tableNumber: string;
}

interface StoredCartState {
  items: CartItem[];
  orderType: OrderType;
  tableInfo: TableContextInfo | null;
}

interface CartContextValue {
  items: CartItem[];
  orderType: OrderType;
  tableInfo: TableContextInfo | null;
  hydrated: boolean;
  itemCount: number;
  subtotal: number;
  addItem: (item: Omit<CartItem, "cartItemKey">) => void;
  replaceItem: (oldKey: string, nextItem: Omit<CartItem, "cartItemKey">) => void;
  updateQuantity: (cartItemKey: string, quantity: number) => void;
  removeItem: (cartItemKey: string) => void;
  clearCart: () => void;
  setOrderType: (type: OrderType) => void;
  setTableInfo: (info: TableContextInfo | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({
  restaurantSlug,
  initialTable,
  children,
}: {
  restaurantSlug: string;
  initialTable?: TableContextInfo | null;
  children: React.ReactNode;
}) {
  const storageKey = `dineflow_cart_${restaurantSlug}`;
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<StoredCartState>({
    items: [],
    orderType: initialTable ? "dine_in" : "takeaway",
    tableInfo: initialTable ?? null,
  });

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredCartState;
          setState({
            items: Array.isArray(parsed.items) ? parsed.items : [],
            orderType: initialTable
              ? "dine_in"
              : parsed.orderType || "takeaway",
            tableInfo: initialTable ?? parsed.tableInfo ?? null,
          });
        } else if (initialTable) {
          setState((prev) => ({
            ...prev,
            orderType: "dine_in",
            tableInfo: initialTable,
          }));
        }
      } catch {
        // Ignore storage parse error
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [storageKey, initialTable]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, storageKey, hydrated]);

  const addItem = useCallback((item: Omit<CartItem, "cartItemKey">) => {
    const key = buildCartItemKey(
      item.productId,
      item.variantId,
      item.modifiers.map((m) => m.optionId),
      item.specialInstructions
    );

    setState((prev) => {
      const existingIdx = prev.items.findIndex((i) => i.cartItemKey === key);
      if (existingIdx >= 0) {
        const updated = [...prev.items];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: Math.min(100, updated[existingIdx].quantity + item.quantity),
        };
        return { ...prev, items: updated };
      }
      return {
        ...prev,
        items: [...prev.items, { ...item, cartItemKey: key }],
      };
    });
  }, []);

  const replaceItem = useCallback(
    (oldKey: string, nextItem: Omit<CartItem, "cartItemKey">) => {
      const newKey = buildCartItemKey(
        nextItem.productId,
        nextItem.variantId,
        nextItem.modifiers.map((m) => m.optionId),
        nextItem.specialInstructions
      );
      setState((prev) => {
        const filtered = prev.items.filter((i) => i.cartItemKey !== oldKey);
        const existingIdx = filtered.findIndex((i) => i.cartItemKey === newKey);
        if (existingIdx >= 0) {
          filtered[existingIdx] = {
            ...filtered[existingIdx],
            quantity: Math.min(
              100,
              filtered[existingIdx].quantity + nextItem.quantity
            ),
          };
          return { ...prev, items: filtered };
        }
        return {
          ...prev,
          items: [...filtered, { ...nextItem, cartItemKey: newKey }],
        };
      });
    },
    []
  );

  const updateQuantity = useCallback((cartItemKey: string, quantity: number) => {
    setState((prev) => {
      if (quantity <= 0) {
        return {
          ...prev,
          items: prev.items.filter((i) => i.cartItemKey !== cartItemKey),
        };
      }
      return {
        ...prev,
        items: prev.items.map((i) =>
          i.cartItemKey === cartItemKey
            ? { ...i, quantity: Math.min(100, quantity) }
            : i
        ),
      };
    });
  }, []);

  const removeItem = useCallback((cartItemKey: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.cartItemKey !== cartItemKey),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, items: [] }));
  }, []);

  const setOrderType = useCallback((orderType: OrderType) => {
    setState((prev) => ({ ...prev, orderType }));
  }, []);

  const setTableInfo = useCallback((tableInfo: TableContextInfo | null) => {
    setState((prev) => ({
      ...prev,
      tableInfo,
      orderType: tableInfo ? "dine_in" : prev.orderType,
    }));
  }, []);

  const itemCount = state.items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = state.items.reduce(
    (sum, i) => sum + i.unitPrice * i.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items: state.items,
        orderType: state.orderType,
        tableInfo: state.tableInfo,
        hydrated,
        itemCount,
        subtotal,
        addItem,
        replaceItem,
        updateQuantity,
        removeItem,
        clearCart,
        setOrderType,
        setTableInfo,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
