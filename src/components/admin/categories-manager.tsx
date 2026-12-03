"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, FolderTree } from "lucide-react";
import type { Category } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUploader } from "@/components/admin/image-uploader";
import { useToast } from "@/components/ui/toast";

export function CategoriesManager({
  restaurantId,
  initialCategories,
}: {
  restaurantId: string;
  initialCategories: Category[];
}) {
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setImageUrl(null);
    setDisplayOrder(categories.length);
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? "");
    setImageUrl(cat.image_url);
    setDisplayOrder(cat.display_order);
    setIsActive(cat.is_active);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        description: description || null,
        image_url: imageUrl || null,
        display_order: Number(displayOrder),
        is_active: isActive,
      };
      const url = editing
        ? `/api/admin/categories/${editing.id}`
        : "/api/admin/categories";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save category");

      if (editing) {
        setCategories((prev) =>
          prev
            .map((c) => (c.id === editing.id ? json.category : c))
            .sort((a, b) => a.display_order - b.display_order)
        );
        toast({ title: "Category updated", type: "success" });
      } else {
        setCategories((prev) =>
          [...prev, json.category].sort(
            (a, b) => a.display_order - b.display_order
          )
        );
        toast({ title: "Category created", type: "success" });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete");
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      toast({ title: "Category deleted", type: "success" });
    } catch (err) {
      toast({
        title: "Cannot delete category",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  };

  const toggleActive = async (cat: Category) => {
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !cat.is_active }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? json.category : c))
      );
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Categories</h1>
          <p className="text-sm text-stone-500">
            Organize your menu into clear sections
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <FolderTree className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">No categories yet</h3>
          <p className="mt-1 text-sm text-stone-500">
            Create your first menu category (e.g., Starters, Ramen, Drinks).
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 flex flex-col gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                {cat.image_url ? (
                  <img
                    src={cat.image_url}
                    alt={cat.name}
                    className="h-16 w-16 rounded-xl object-cover border border-stone-100 shrink-0"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-xl bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                    <FolderTree className="h-6 w-6" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-stone-900 truncate">
                      {cat.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => toggleActive(cat)}
                      className="cursor-pointer"
                    >
                      <Badge variant={cat.is_active ? "success" : "secondary"}>
                        {cat.is_active ? "Active" : "Disabled"}
                      </Badge>
                    </button>
                  </div>
                  <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                    {cat.description || "No description"}
                  </p>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Order: {cat.display_order}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEdit(cat)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => handleDelete(cat)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader onClose={() => setDialogOpen(false)}>
          <DialogTitle>
            {editing ? "Edit Category" : "Create Category"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Category Name *</Label>
            <Input
              id="cat-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Signature Ramen"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cat-desc">Description</Label>
            <Textarea
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-order">Display Order</Label>
              <Input
                id="cat-order"
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-amber-600 h-4 w-4"
                />
                Active on Menu
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Category Image</Label>
            <ImageUploader
              restaurantId={restaurantId}
              folder="categories"
              value={imageUrl}
              onUploaded={(url) => setImageUrl(url)}
              onClear={() => setImageUrl(null)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Category"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
