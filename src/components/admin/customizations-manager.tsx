"use client";

import { useState } from "react";
import { Plus, Trash2, Sliders } from "lucide-react";
import type { ModifierGroup, ModifierOption } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";

export function CustomizationsManager({
  initialGroups,
  currencySymbol,
}: {
  initialGroups: ModifierGroup[];
  currencySymbol: string;
}) {
  const [groups, setGroups] = useState<ModifierGroup[]>(initialGroups);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectionType, setSelectionType] = useState<"single" | "multiple">(
    "single"
  );
  const [isRequired, setIsRequired] = useState(false);
  const [minSel, setMinSel] = useState(0);
  const [maxSel, setMaxSel] = useState(1);

  const [optionDialogGroup, setOptionDialogGroup] =
    useState<ModifierGroup | null>(null);
  const [optName, setOptName] = useState("");
  const [optPrice, setOptPrice] = useState("0");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/modifiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName,
          selection_type: selectionType,
          is_required: isRequired,
          min_selections: Number(minSel),
          max_selections: selectionType === "single" ? 1 : Number(maxSel),
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setGroups((prev) => [...prev, json.group]);
      setGroupDialogOpen(false);
      setGroupName("");
      toast({ title: "Customization group created", type: "success" });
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

  const handleDeleteGroup = async (id: string) => {
    if (!confirm("Delete this customization group and all its options?")) return;
    try {
      const res = await fetch(`/api/admin/modifiers/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      setGroups((prev) => prev.filter((g) => g.id !== id));
      toast({ title: "Group deleted", type: "success" });
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    }
  };

  const handleAddOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!optionDialogGroup) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/modifiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "option",
          modifier_group_id: optionDialogGroup.id,
          name: optName,
          price_delta: Number(optPrice),
          is_available: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setGroups((prev) =>
        prev.map((g) =>
          g.id === optionDialogGroup.id
            ? {
                ...g,
                modifier_options: [...(g.modifier_options ?? []), json.option],
              }
            : g
        )
      );
      setOptName("");
      setOptPrice("0");
      setOptionDialogGroup(null);
      toast({ title: "Option added", type: "success" });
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

  const toggleOptionAvailability = async (
    groupId: string,
    opt: ModifierOption
  ) => {
    try {
      const res = await fetch(`/api/admin/modifiers/${opt.id}?kind=option`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_available: !opt.is_available }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? {
                ...g,
                modifier_options: (g.modifier_options ?? []).map((o) =>
                  o.id === opt.id ? json.option : o
                ),
              }
            : g
        )
      );
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    }
  };

  const deleteOption = async (groupId: string, optId: string) => {
    try {
      const res = await fetch(`/api/admin/modifiers/${optId}?kind=option`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? {
                ...g,
                modifier_options: (g.modifier_options ?? []).filter(
                  (o) => o.id !== optId
                ),
              }
            : g
        )
      );
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
        type: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Customizations &amp; Add-ons
          </h1>
          <p className="text-sm text-stone-500">
            Create reusable modifier groups (spice levels, toppings, broths) and
            assign them to products
          </p>
        </div>
        <Button onClick={() => setGroupDialogOpen(true)}>
          <Plus className="h-4 w-4" />
          New Group
        </Button>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <Sliders className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">
            No customization groups yet
          </h3>
          <p className="mt-1 text-sm text-stone-500">
            Create groups like &ldquo;Spice Level&rdquo; or &ldquo;Extra
            Toppings&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {groups.map((grp) => (
            <div
              key={grp.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-stone-900">{grp.name}</h3>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    <Badge variant="secondary" className="capitalize">
                      {grp.selection_type}-select
                    </Badge>
                    <Badge variant={grp.is_required ? "warning" : "outline"}>
                      {grp.is_required ? "Required" : "Optional"}
                    </Badge>
                    <Badge variant="outline">
                      Min {grp.min_selections} / Max {grp.max_selections}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOptionDialogGroup(grp)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Option
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600"
                    onClick={() => handleDeleteGroup(grp.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="divide-y divide-stone-100">
                {(grp.modifier_options ?? []).length === 0 ? (
                  <p className="text-xs text-stone-400 py-2">
                    No options added yet.
                  </p>
                ) : (
                  (grp.modifier_options ?? []).map((opt) => (
                    <div
                      key={opt.id}
                      className="py-2 flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            opt.is_available
                              ? "font-medium text-stone-800"
                              : "line-through text-stone-400"
                          }
                        >
                          {opt.name}
                        </span>
                        <span className="text-xs text-stone-500">
                          +{formatCurrency(opt.price_delta, currencySymbol)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleOptionAvailability(grp.id, opt)}
                          className="cursor-pointer"
                        >
                          <Badge
                            variant={opt.is_available ? "success" : "secondary"}
                          >
                            {opt.is_available ? "Available" : "Off"}
                          </Badge>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOption(grp.id, opt.id)}
                          className="text-stone-400 hover:text-red-600 cursor-pointer"
                          aria-label="Delete option"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Group Dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogHeader onClose={() => setGroupDialogOpen(false)}>
          <DialogTitle>Create Customization Group</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Group Name *</Label>
            <Input
              required
              placeholder="e.g., Spice Level, Extra Toppings"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Selection Type</Label>
              <select
                value={selectionType}
                onChange={(e) =>
                  setSelectionType(e.target.value as "single" | "multiple")
                }
                className="flex h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="single">Single Select</option>
                <option value="multiple">Multiple Select</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRequired}
                  onChange={(e) => {
                    setIsRequired(e.target.checked);
                    if (e.target.checked && minSel === 0) setMinSel(1);
                  }}
                  className="accent-amber-600 h-4 w-4"
                />
                Required Selection
              </label>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Min Selections</Label>
              <Input
                type="number"
                min={0}
                value={minSel}
                onChange={(e) => setMinSel(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Max Selections</Label>
              <Input
                type="number"
                min={1}
                disabled={selectionType === "single"}
                value={selectionType === "single" ? 1 : maxSel}
                onChange={(e) => setMaxSel(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setGroupDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Create Group"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Option Dialog */}
      <Dialog
        open={Boolean(optionDialogGroup)}
        onOpenChange={(o) => {
          if (!o) setOptionDialogGroup(null);
        }}
      >
        <DialogHeader onClose={() => setOptionDialogGroup(null)}>
          <DialogTitle>
            Add Option to {optionDialogGroup?.name}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleAddOption} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Option Name *</Label>
            <Input
              required
              placeholder="e.g., Extra Egg, Hot, Tonkotsu Broth"
              value={optName}
              onChange={(e) => setOptName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Additional Price ({currencySymbol})</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              required
              value={optPrice}
              onChange={(e) => setOptPrice(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOptionDialogGroup(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Adding..." : "Add Option"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
