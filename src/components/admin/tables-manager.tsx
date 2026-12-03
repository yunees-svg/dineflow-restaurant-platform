"use client";

import { useState, useEffect } from "react";
import QRCode from "qrcode";
import {
  Plus,
  QrCode,
  Download,
  Printer,
  Trash2,
  Pencil,
  Users,
} from "lucide-react";
import type { RestaurantTable } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export function TablesManager({
  restaurantSlug,
  restaurantName,
  initialTables,
}: {
  restaurantSlug: string;
  restaurantName: string;
  initialTables: RestaurantTable[];
}) {
  const [tables, setTables] = useState<RestaurantTable[]>(initialTables);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [tableNumber, setTableNumber] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [floorSection, setFloorSection] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");

    Promise.all(
      tables.map(async (t) => {
        const url = `${origin}/${restaurantSlug}?table=${t.table_code}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 320,
          margin: 2,
          color: { dark: "#1c1917", light: "#ffffff" },
        });
        return [t.id, dataUrl] as const;
      })
    ).then((entries) => {
      setQrMap(Object.fromEntries(entries));
    });
  }, [tables, restaurantSlug]);

  const openCreate = () => {
    setEditing(null);
    setTableNumber("");
    setCapacity(4);
    setFloorSection("");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEdit = (t: RestaurantTable) => {
    setEditing(t);
    setTableNumber(t.table_number);
    setCapacity(t.capacity);
    setFloorSection(t.floor_section ?? "");
    setIsActive(t.is_active);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        table_number: tableNumber,
        capacity: Number(capacity),
        floor_section: floorSection || null,
        is_active: isActive,
      };
      const url = editing
        ? `/api/admin/tables/${editing.id}`
        : "/api/admin/tables";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      if (editing) {
        setTables((prev) =>
          prev.map((t) => (t.id === editing.id ? json.table : t))
        );
        toast({ title: "Table updated", type: "success" });
      } else {
        setTables((prev) => [...prev, json.table]);
        toast({ title: "Table created", type: "success" });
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

  const handleDelete = async (t: RestaurantTable) => {
    if (!confirm(`Delete Table ${t.table_number}?`)) return;
    try {
      const res = await fetch(`/api/admin/tables/${t.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setTables((prev) => prev.filter((item) => item.id !== t.id));
      toast({ title: "Table deleted", type: "success" });
    } catch (err) {
      toast({
        title: "Cannot delete table",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  };

  const downloadQr = (t: RestaurantTable) => {
    const dataUrl = qrMap[t.id];
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${restaurantSlug}-table-${t.table_number}-qr.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Tables &amp; QR Codes
          </h1>
          <p className="text-sm text-stone-500">
            Generate unique QR codes for dine-in table ordering
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print All QRs
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Table
          </Button>
        </div>
      </div>

      {tables.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
          <QrCode className="h-10 w-10 text-stone-300 mx-auto" />
          <h3 className="mt-3 font-semibold text-stone-900">No tables yet</h3>
          <p className="mt-1 text-sm text-stone-500">
            Add tables to generate scannable QR codes for dine-in customers.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col items-center text-center shadow-xs break-inside-avoid"
            >
              <div className="w-full flex items-center justify-between mb-3">
                <span className="font-bold text-lg text-stone-900">
                  Table {t.table_number}
                </span>
                <Badge variant={t.is_active ? "success" : "secondary"}>
                  {t.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>

              {qrMap[t.id] ? (
                <img
                  src={qrMap[t.id]}
                  alt={`QR Code for Table ${t.table_number}`}
                  className="h-44 w-44 rounded-xl border border-stone-100"
                />
              ) : (
                <div className="h-44 w-44 rounded-xl bg-stone-100 animate-pulse" />
              )}

              <p className="mt-3 text-xs font-semibold text-stone-800">
                {restaurantName} — Scan to Order
              </p>
              <div className="mt-1 flex items-center gap-3 text-xs text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {t.capacity} seats
                </span>
                {t.floor_section && <span>• {t.floor_section}</span>}
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 w-full flex items-center justify-between gap-2 no-print">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadQr(t)}
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </Button>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openEdit(t)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600"
                    onClick={() => handleDelete(t)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogHeader onClose={() => setDialogOpen(false)}>
          <DialogTitle>
            {editing ? `Edit Table ${editing.table_number}` : "Add Table"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Table Number / Name *</Label>
              <Input
                required
                placeholder="e.g., 1, A2, Patio-3"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Seating Capacity *</Label>
              <Input
                type="number"
                min={1}
                max={50}
                required
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Section / Floor (Optional)</Label>
            <Input
              placeholder="e.g., Ground Floor, Rooftop"
              value={floorSection}
              onChange={(e) => setFloorSection(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-amber-600 h-4 w-4"
            />
            Table Active for Ordering
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Table"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
