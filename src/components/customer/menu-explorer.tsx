"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, Plus, ShoppingBag, SlidersHorizontal, UtensilsCrossed } from "lucide-react";
import type {
  Category,
  DietaryType,
  ProductWithDetails,
  Restaurant,
  RestaurantSettings,
} from "@/types/database";
import { DietaryBadge } from "@/components/shared/dietary-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ProductCustomizer } from "@/components/customer/product-customizer";
import { useCart } from "@/components/customer/cart-provider";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, cn } from "@/lib/utils";

interface MenuExplorerProps {
  restaurant: Restaurant;
  settings: RestaurantSettings;
  categories: Category[];
  products: ProductWithDetails[];
  initialCategory?: string;
  initialQuery?: string;
}

export function MenuExplorer({
  restaurant,
  settings,
  categories,
  products,
  initialCategory = "all",
  initialQuery = "",
}: MenuExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [dietaryFilter, setDietaryFilter] = useState<"all" | DietaryType>("all");
  const [activeProduct, setActiveProduct] =
    useState<ProductWithDetails | null>(null);

  const { addItem, itemCount, subtotal } = useCart();
  const { toast } = useToast();
  const currency = settings?.currency_symbol || "₹";

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "all" && p.category_id !== selectedCategory) {
        return false;
      }
      if (dietaryFilter !== "all" && p.dietary_type !== dietaryFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedCategory, dietaryFilter, searchQuery]);

  const handleQuickAddOrCustomize = (product: ProductWithDetails) => {
    const hasVariants = product.product_variants.some((v) => v.is_available);
    const hasModifiers = product.modifier_groups.length > 0;
    if (hasVariants || hasModifiers) {
      setActiveProduct(product);
      return;
    }

    const primaryImage =
      product.product_images.find((i) => i.is_primary)?.image_url ??
      product.product_images[0]?.image_url ??
      null;

    addItem({
      productId: product.id,
      productName: product.name,
      imageUrl: primaryImage,
      basePrice: Number(product.base_price),
      variantId: null,
      variantName: null,
      variantPriceDelta: 0,
      modifiers: [],
      quantity: 1,
      specialInstructions: "",
      unitPrice: Number(product.base_price),
    });

    toast({
      title: "Added to cart",
      description: `1 × ${product.name}`,
      type: "success",
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 pb-28">
      {/* Search & Dietary Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <Input
            type="search"
            placeholder="Search dishes, ingredients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <SlidersHorizontal className="h-4 w-4 text-stone-400 shrink-0 mr-1" />
          {(
            [
              { key: "all", label: "All" },
              { key: "veg", label: "Veg" },
              { key: "non_veg", label: "Non-Veg" },
              { key: "vegan", label: "Vegan" },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setDietaryFilter(f.key)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer",
                dietaryFilter === f.key
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal Category Navigation */}
      <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
            selectedCategory === "all"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100"
          )}
        >
          All Categories ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
              selectedCategory === cat.id
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100"
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Products Grid */}
      {filteredProducts.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <UtensilsCrossed className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">
            No matching dishes found
          </h3>
          <p className="mt-1 text-sm text-stone-500">
            Try clearing your search or selecting another category.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const imgUrl =
              product.product_images.find((i) => i.is_primary)?.image_url ??
              product.product_images[0]?.image_url;
            const hasCustomization =
              product.product_variants.some((v) => v.is_available) ||
              product.modifier_groups.length > 0;

            return (
              <div
                key={product.id}
                className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
              >
                <Link
                  href={`/${restaurant.slug}/product/${product.id}`}
                  className="block h-44 bg-stone-100 relative overflow-hidden"
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={product.name}
                      className={cn(
                        "h-full w-full object-cover transition-transform duration-300 hover:scale-105",
                        !product.is_available && "grayscale opacity-60"
                      )}
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-stone-100 text-stone-300">
                      <UtensilsCrossed className="h-10 w-10" />
                    </div>
                  )}
                  {!product.is_available && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Badge variant="destructive">Unavailable</Badge>
                    </span>
                  )}
                </Link>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DietaryBadge type={product.dietary_type} />
                      {product.category && (
                        <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    {product.is_featured && (
                      <Badge variant="warning" className="text-[10px]">
                        Bestseller
                      </Badge>
                    )}
                  </div>

                  <Link
                    href={`/${restaurant.slug}/product/${product.id}`}
                    className="mt-2 font-bold text-stone-900 hover:text-amber-700 line-clamp-1"
                  >
                    {product.name}
                  </Link>

                  {product.description && (
                    <p className="mt-1 text-xs text-stone-600 line-clamp-2 flex-1">
                      {product.description}
                    </p>
                  )}

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-base font-bold text-stone-900">
                        {formatCurrency(product.base_price, currency)}
                      </span>
                      {hasCustomization && (
                        <p className="text-[11px] text-stone-500">
                          Customizable
                        </p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      disabled={!product.is_available || !restaurant.is_open}
                      onClick={() => handleQuickAddOrCustomize(product)}
                    >
                      <Plus className="h-4 w-4" />
                      {hasCustomization ? "Customize" : "Add"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Customizer Modal */}
      <Dialog
        open={Boolean(activeProduct)}
        onOpenChange={(open) => {
          if (!open) setActiveProduct(null);
        }}
      >
        {activeProduct && (
          <>
            <DialogHeader onClose={() => setActiveProduct(null)}>
              <DialogTitle>Customize Dish</DialogTitle>
            </DialogHeader>
            <ProductCustomizer
              product={activeProduct}
              currencySymbol={currency}
              onComplete={() => setActiveProduct(null)}
            />
          </>
        )}
      </Dialog>

      {/* Sticky Bottom Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-30 px-4">
          <div className="mx-auto max-w-2xl">
            <Link
              href={`/${restaurant.slug}/cart`}
              className="flex items-center justify-between rounded-2xl bg-stone-900 px-5 py-3.5 text-white shadow-xl hover:bg-stone-800 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 font-bold text-sm">
                  {itemCount}
                </span>
                <div>
                  <p className="text-sm font-semibold">
                    {itemCount} {itemCount === 1 ? "item" : "items"} in cart
                  </p>
                  <p className="text-xs text-stone-300">
                    Subtotal: {formatCurrency(subtotal, currency)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400">
                View Cart <ShoppingBag className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
