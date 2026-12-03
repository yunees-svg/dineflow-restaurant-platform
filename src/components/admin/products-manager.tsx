"use client";

import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  UtensilsCrossed,
  X,
  Search,
} from "lucide-react";
import type {
  Category,
  DietaryType,
  ModifierGroup,
  Product,
  ProductImage,
  ProductVariant,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DietaryBadge } from "@/components/shared/dietary-badge";
import { ImageUploader } from "@/components/admin/image-uploader";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";

export interface AdminProductRow extends Product {
  product_images: ProductImage[];
  product_variants: ProductVariant[];
  product_modifier_groups: Array<{ modifier_group_id: string }>;
}

export function ProductsManager({
  restaurantId,
  initialProducts,
  categories: initialCategories,
  modifierGroups,
  currencySymbol,
}: {
  restaurantId: string;
  initialProducts: AdminProductRow[];
  categories: Category[];
  modifierGroups: ModifierGroup[];
  currencySymbol: string;
}) {
  const [products, setProducts] = useState<AdminProductRow[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProductRow | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(initialCategories[0]?.id ?? "");
  const [basePrice, setBasePrice] = useState("0");
  const [dietaryType, setDietaryType] = useState<DietaryType>("veg");
  const [sku, setSku] = useState("");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [images, setImages] = useState<
    Array<{ image_url: string; storage_path: string }>
  >([]);
  const [variants, setVariants] = useState<
    Array<{ name: string; price_delta: number; is_available: boolean }>
  >([]);
  const [selectedModifierIds, setSelectedModifierIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const createInlineCategory = async (catName: string): Promise<string | null> => {
    const trimmed = catName.trim();
    if (!trimmed) return null;
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          display_order: categories.length,
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCategories((prev) => [...prev, json.category]);
      return json.category.id as string;
    } catch (err) {
      toast({
        title: "Could not create category",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
      return null;
    }
  };

  const openCreate = async (presetCombo = false) => {
    setEditing(null);
    setName("");
    setShowNewCategoryInput(false);
    setNewCategoryName("");

    let targetCategoryId = categories[0]?.id ?? "";
    if (presetCombo) {
      const existingCombo = categories.find(
        (c) => c.name.trim().toLowerCase() === "combos"
      );
      if (existingCombo) {
        targetCategoryId = existingCombo.id;
      } else {
        const createdId = await createInlineCategory("Combos");
        if (createdId) targetCategoryId = createdId;
      }
    }

    setCategoryId(targetCategoryId);
    setBasePrice("0");
    setDietaryType("veg");
    setSku("");
    setDescription("");
    setDisplayOrder(products.length);
    setIsAvailable(true);
    setIsFeatured(false);
    setImages([]);
    setVariants([]);
    setSelectedModifierIds([]);
    setDialogOpen(true);
  };

  const openEdit = (p: AdminProductRow) => {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.category_id);
    setBasePrice(String(p.base_price));
    setDietaryType(p.dietary_type);
    setSku(p.sku ?? "");
    setDescription(p.description ?? "");
    setDisplayOrder(p.display_order);
    setIsAvailable(p.is_available);
    setIsFeatured(p.is_featured);
    setImages(
      p.product_images.map((i) => ({
        image_url: i.image_url,
        storage_path: i.storage_path,
      }))
    );
    setVariants(
      p.product_variants.map((v) => ({
        name: v.name,
        price_delta: Number(v.price_delta),
        is_available: v.is_available,
      }))
    );
    setSelectedModifierIds(
      p.product_modifier_groups.map((m) => m.modifier_group_id)
    );
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        category_id: categoryId,
        base_price: Number(basePrice),
        dietary_type: dietaryType,
        sku: sku || null,
        description: description || null,
        display_order: Number(displayOrder),
        is_available: isAvailable,
        is_featured: isFeatured,
        images,
        variants,
        modifier_group_ids: selectedModifierIds,
      };

      const url = editing
        ? `/api/admin/products/${editing.id}`
        : "/api/admin/products";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save product");

      if (editing) {
        setProducts((prev) =>
          prev.map((p) => (p.id === editing.id ? json.product : p))
        );
        toast({ title: "Product updated", type: "success" });
      } else {
        setProducts((prev) => [...prev, json.product]);
        toast({ title: "Product created", type: "success" });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: AdminProductRow) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      toast({ title: "Product deleted", type: "success" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    }
  };

  const toggleAvailability = async (p: AdminProductRow) => {
    try {
      const res = await fetch(`/api/admin/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available: !p.is_available }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setProducts((prev) =>
        prev.map((item) => (item.id === p.id ? json.product : item))
      );
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    }
  };

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Food &amp; Combos
          </h1>
          <p className="text-sm text-stone-500">
            Add food items, rates, photos, and combos to display on the menu
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => openCreate(true)}>
            <Plus className="h-4 w-4" />
            Add Combo
          </Button>
          <Button onClick={() => openCreate(false)}>
            <Plus className="h-4 w-4" />
            Add Food
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <Input
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <UtensilsCrossed className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">No products yet</h3>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs text-stone-500 uppercase">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Variants</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((p) => {
                  const thumb = p.product_images[0]?.image_url;
                  return (
                    <tr key={p.id} className="hover:bg-stone-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={p.name}
                              className="h-11 w-11 rounded-lg object-cover border border-stone-200 shrink-0"
                            />
                          ) : (
                            <div className="h-11 w-11 rounded-lg bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                              <UtensilsCrossed className="h-4 w-4" />
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <DietaryBadge type={p.dietary_type} />
                              <span className="font-semibold text-stone-900">
                                {p.name}
                              </span>
                              {p.is_featured && (
                                <Badge variant="warning" className="text-[10px]">
                                  Featured
                                </Badge>
                              )}
                            </div>
                            {p.sku && (
                              <p className="text-xs text-stone-400">
                                SKU: {p.sku}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {categoryMap.get(p.category_id) ?? "—"}
                      </td>
                      <td className="py-3 px-4 font-semibold text-stone-900">
                        {formatCurrency(p.base_price, currencySymbol)}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {p.product_variants.length}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleAvailability(p)}
                          className="cursor-pointer"
                        >
                          <Badge
                            variant={p.is_available ? "success" : "destructive"}
                          >
                            {p.is_available ? "Available" : "Unavailable"}
                          </Badge>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => handleDelete(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader onClose={() => setDialogOpen(false)}>
          <DialogTitle>
            {editing ? "Edit Product" : "Create Product"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Product Name *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Spicy Chicken Ramen"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Category *</Label>
                <button
                  type="button"
                  onClick={() => setShowNewCategoryInput((s) => !s)}
                  className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  {showNewCategoryInput ? "Cancel" : "+ New Category"}
                </button>
              </div>
              {showNewCategoryInput ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., Biryani, Combos"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={async () => {
                      const createdId = await createInlineCategory(newCategoryName);
                      if (createdId) {
                        setCategoryId(createdId);
                        setNewCategoryName("");
                        setShowNewCategoryInput(false);
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
              ) : (
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
                >
                  {categories.length === 0 && (
                    <option value="">Click + New Category</option>
                  )}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Rate / Price ({currencySymbol}) *</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                required
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Dietary Type</Label>
              <select
                value={dietaryType}
                onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="veg">Veg</option>
                <option value="non_veg">Non-Veg</option>
                <option value="egg">Egg</option>
                <option value="vegan">Vegan</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>SKU (Optional)</Label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="RAM-001"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rich broth, handmade noodles, soft-boiled egg..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Available for order
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Featured on Landing Page
            </label>
          </div>

          {/* Images */}
          <div className="space-y-2 border-t border-stone-200 pt-3">
            <Label>Product Images</Label>
            <div className="flex flex-wrap gap-2">
              {images.map((img, idx) => (
                <div key={img.storage_path} className="relative">
                  <img
                    src={img.image_url}
                    alt="Product"
                    className="h-16 w-16 rounded-lg object-cover border border-stone-200"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 p-0.5 text-white cursor-pointer"
                    aria-label="Remove image"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <ImageUploader
              restaurantId={restaurantId}
              folder="products"
              onUploaded={(url, storage_path) =>
                setImages((prev) => [
                  ...prev,
                  { image_url: url, storage_path },
                ])
              }
              label="Add Product Photo"
            />
          </div>

          {/* Optional Variants & Customizations */}
          <details className="border-t border-stone-200 pt-3">
            <summary className="text-xs font-semibold text-stone-600 cursor-pointer select-none">
              Optional: Variants &amp; Customizations
            </summary>
            <div className="mt-3 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Variants (e.g., Half, Full)</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        { name: "", price_delta: 0, is_available: true },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Variant
                  </Button>
                </div>
                {variants.map((v, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      placeholder="Variant name (e.g., Full)"
                      required
                      value={v.name}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                    />
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="+Rate"
                      className="w-28"
                      value={v.price_delta}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, price_delta: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-red-600 p-1 cursor-pointer"
                      aria-label="Remove variant"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {modifierGroups.length > 0 && (
                <div className="space-y-2">
                  <Label>Assign Customization Groups</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {modifierGroups.map((grp) => {
                      const checked = selectedModifierIds.includes(grp.id);
                      return (
                        <label
                          key={grp.id}
                          className="flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium cursor-pointer hover:bg-stone-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedModifierIds((prev) => [
                                  ...prev,
                                  grp.id,
                                ]);
                              } else {
                                setSelectedModifierIds((prev) =>
                                  prev.filter((id) => id !== grp.id)
                                );
                              }
                            }}
                            className="accent-amber-600"
                          />
                          <span className="truncate">{grp.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </details>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Product"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
