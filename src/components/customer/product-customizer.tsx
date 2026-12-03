"use client";

import { useState, useMemo } from "react";
import { Minus, Plus, Check, AlertCircle } from "lucide-react";
import type {
  CartItem,
  CartModifierSelection,
  ProductWithDetails,
} from "@/types/database";
import { DietaryBadge } from "@/components/shared/dietary-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/components/customer/cart-provider";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, cn } from "@/lib/utils";

interface ProductCustomizerProps {
  product: ProductWithDetails;
  currencySymbol: string;
  editingCartItem?: CartItem | null;
  onComplete?: () => void;
}

export function ProductCustomizer({
  product,
  currencySymbol,
  editingCartItem,
  onComplete,
}: ProductCustomizerProps) {
  const { addItem, replaceItem } = useCart();
  const { toast } = useToast();

  const availableVariants = useMemo(
    () => product.product_variants.filter((v) => v.is_available),
    [product.product_variants]
  );

  const defaultVariantId = useMemo(() => {
    if (editingCartItem?.variantId) return editingCartItem.variantId;
    const def = availableVariants.find((v) => v.is_default);
    return def?.id ?? availableVariants[0]?.id ?? null;
  }, [availableVariants, editingCartItem]);

  const initialModifierMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const grp of product.modifier_groups) {
      if (editingCartItem) {
        map[grp.id] = editingCartItem.modifiers
          .filter((m) => m.groupId === grp.id)
          .map((m) => m.optionId);
      } else {
        const defaults = (grp.modifier_options ?? [])
          .filter((o) => o.is_available && o.is_default)
          .map((o) => o.id);
        map[grp.id] =
          grp.selection_type === "single" ? defaults.slice(0, 1) : defaults;
      }
    }
    return map;
  }, [product.modifier_groups, editingCartItem]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    defaultVariantId
  );
  const [selectedByGroup, setSelectedByGroup] =
    useState<Record<string, string[]>>(initialModifierMap);
  const [quantity, setQuantity] = useState<number>(
    editingCartItem?.quantity ?? 1
  );
  const [specialInstructions, setSpecialInstructions] = useState<string>(
    editingCartItem?.specialInstructions ?? ""
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedVariant = availableVariants.find(
    (v) => v.id === selectedVariantId
  );

  const selectedModifiers: CartModifierSelection[] = useMemo(() => {
    const list: CartModifierSelection[] = [];
    for (const grp of product.modifier_groups) {
      const chosenIds = selectedByGroup[grp.id] ?? [];
      for (const opt of grp.modifier_options ?? []) {
        if (chosenIds.includes(opt.id) && opt.is_available) {
          list.push({
            groupId: grp.id,
            groupName: grp.name,
            optionId: opt.id,
            optionName: opt.name,
            priceDelta: Number(opt.price_delta),
          });
        }
      }
    }
    return list;
  }, [product.modifier_groups, selectedByGroup]);

  const unitPrice = useMemo(() => {
    const base = Number(product.base_price);
    const varDelta = selectedVariant ? Number(selectedVariant.price_delta) : 0;
    const modDelta = selectedModifiers.reduce(
      (sum, m) => sum + m.priceDelta,
      0
    );
    return Math.max(0, base + varDelta + modDelta);
  }, [product.base_price, selectedVariant, selectedModifiers]);

  const totalPrice = unitPrice * quantity;

  const toggleOption = (
    groupId: string,
    optionId: string,
    selectionType: "single" | "multiple",
    maxSelections: number
  ) => {
    setValidationError(null);
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? [];
      if (selectionType === "single") {
        return { ...prev, [groupId]: [optionId] };
      }
      if (current.includes(optionId)) {
        return { ...prev, [groupId]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= maxSelections) {
        return prev;
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const handleSubmit = () => {
    if (!product.is_available) return;

    // Validate all modifier groups
    for (const grp of product.modifier_groups) {
      const count = (selectedByGroup[grp.id] ?? []).length;
      const requiredMin = grp.is_required
        ? Math.max(grp.min_selections, 1)
        : grp.min_selections;
      if (count < requiredMin) {
        setValidationError(
          `Please select at least ${requiredMin} option(s) for "${grp.name}".`
        );
        return;
      }
      if (count > grp.max_selections) {
        setValidationError(
          `You can select at most ${grp.max_selections} option(s) for "${grp.name}".`
        );
        return;
      }
    }

    const primaryImage =
      product.product_images.find((i) => i.is_primary)?.image_url ??
      product.product_images[0]?.image_url ??
      null;

    const payload: Omit<CartItem, "cartItemKey"> = {
      productId: product.id,
      productName: product.name,
      imageUrl: primaryImage,
      basePrice: Number(product.base_price),
      variantId: selectedVariant?.id ?? null,
      variantName: selectedVariant?.name ?? null,
      variantPriceDelta: selectedVariant ? Number(selectedVariant.price_delta) : 0,
      modifiers: selectedModifiers,
      quantity,
      specialInstructions: specialInstructions.trim(),
      unitPrice,
    };

    if (editingCartItem) {
      replaceItem(editingCartItem.cartItemKey, payload);
      toast({
        title: "Cart item updated",
        description: `${product.name} updated in your cart.`,
        type: "success",
      });
    } else {
      addItem(payload);
      toast({
        title: "Added to cart",
        description: `${quantity} × ${product.name}`,
        type: "success",
      });
    }

    onComplete?.();
  };

  const images = product.product_images;
  const activeImage = images[activeImageIdx]?.image_url;

  return (
    <div className="space-y-6">
      {images.length > 0 && (
        <div className="space-y-2">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-stone-100 border border-stone-200">
            <img
              src={activeImage}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={cn(
                    "h-14 w-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer",
                    idx === activeImageIdx
                      ? "border-amber-600"
                      : "border-transparent opacity-70 hover:opacity-100"
                  )}
                >
                  <img
                    src={img.image_url}
                    alt={img.alt_text || product.name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center gap-2">
          <DietaryBadge type={product.dietary_type} />
          {!product.is_available && (
            <Badge variant="destructive">Currently Unavailable</Badge>
          )}
          {product.is_featured && <Badge variant="warning">Featured</Badge>}
        </div>
        <h2 className="mt-2 text-2xl font-bold text-stone-900">
          {product.name}
        </h2>
        <p className="mt-1 text-lg font-semibold text-amber-700">
          {formatCurrency(product.base_price, currencySymbol)}
        </p>
        {product.description && (
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            {product.description}
          </p>
        )}
      </div>

      {/* Variants */}
      {availableVariants.length > 0 && (
        <div className="space-y-2.5 border-t border-stone-200 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-stone-900 text-sm">
              Choose Variant
            </h3>
            <Badge variant="secondary">Required</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {availableVariants.map((variant) => {
              const selected = variant.id === selectedVariantId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={cn(
                    "flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer",
                    selected
                      ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  )}
                >
                  <span className="text-sm font-medium text-stone-900">
                    {variant.name}
                  </span>
                  <span className="text-xs text-stone-600 mt-0.5">
                    {Number(variant.price_delta) === 0
                      ? "Base"
                      : `${Number(variant.price_delta) > 0 ? "+" : ""}${formatCurrency(
                          variant.price_delta,
                          currencySymbol
                        )}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Modifier Groups */}
      {product.modifier_groups.map((grp) => {
        const chosen = selectedByGroup[grp.id] ?? [];
        const options = grp.modifier_options ?? [];
        const minReq = grp.is_required
          ? Math.max(grp.min_selections, 1)
          : grp.min_selections;

        return (
          <div
            key={grp.id}
            className="space-y-2.5 border-t border-stone-200 pt-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-stone-900 text-sm">
                  {grp.name}
                </h3>
                <p className="text-xs text-stone-500">
                  {grp.selection_type === "single"
                    ? "Select 1 option"
                    : `Select ${minReq > 0 ? `${minReq} to ` : "up to "}${grp.max_selections} options`}
                </p>
              </div>
              <Badge variant={grp.is_required ? "warning" : "secondary"}>
                {grp.is_required ? "Required" : "Optional"}
              </Badge>
            </div>

            <div className="space-y-2">
              {options.map((opt) => {
                const isSelected = chosen.includes(opt.id);
                const disabled =
                  !opt.is_available ||
                  (!isSelected &&
                    grp.selection_type === "multiple" &&
                    chosen.length >= grp.max_selections);

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      toggleOption(
                        grp.id,
                        opt.id,
                        grp.selection_type,
                        grp.max_selections
                      )
                    }
                    className={cn(
                      "w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                      isSelected
                        ? "border-amber-600 bg-amber-50/70 text-stone-900"
                        : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex h-4 w-4 items-center justify-center border",
                          grp.selection_type === "single"
                            ? "rounded-full"
                            : "rounded-sm",
                          isSelected
                            ? "border-amber-600 bg-amber-600 text-white"
                            : "border-stone-300 bg-white"
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                      <span className="font-medium">
                        {opt.name}
                        {!opt.is_available && " (Unavailable)"}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-stone-600">
                      {Number(opt.price_delta) > 0
                        ? `+${formatCurrency(opt.price_delta, currencySymbol)}`
                        : "Free"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Special Instructions */}
      <div className="space-y-2 border-t border-stone-200 pt-4">
        <label
          htmlFor="special-instructions"
          className="block text-sm font-semibold text-stone-900"
        >
          Special Instructions (Optional)
        </label>
        <Textarea
          id="special-instructions"
          placeholder="E.g., No onions, extra hot, less oil..."
          value={specialInstructions}
          onChange={(e) => setSpecialInstructions(e.target.value)}
          maxLength={300}
        />
      </div>

      {validationError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Quantity & Add to Cart */}
      <div className="flex items-center justify-between gap-4 border-t border-stone-200 pt-4">
        <div className="flex items-center rounded-xl border border-stone-300 bg-white">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="p-2.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-sm font-semibold">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(100, q + 1))}
            className="p-2.5 text-stone-600 hover:text-stone-900 cursor-pointer"
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <Button
          type="button"
          size="lg"
          disabled={!product.is_available}
          onClick={handleSubmit}
          className="flex-1"
        >
          {!product.is_available
            ? "Currently Unavailable"
            : editingCartItem
            ? `Update Item • ${formatCurrency(totalPrice, currencySymbol)}`
            : `Add to Cart • ${formatCurrency(totalPrice, currencySymbol)}`}
        </Button>
      </div>
    </div>
  );
}
