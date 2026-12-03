"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import type {
  OpeningHours,
  Restaurant,
  RestaurantSettings,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUploader } from "@/components/admin/image-uploader";
import { useToast } from "@/components/ui/toast";

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export function SettingsForm({
  restaurant,
  settings,
}: {
  restaurant: Restaurant;
  settings: RestaurantSettings;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState(restaurant.name);
  const [description, setDescription] = useState(restaurant.description ?? "");
  const [logoUrl, setLogoUrl] = useState<string | null>(restaurant.logo_url);
  const [coverUrl, setCoverUrl] = useState<string | null>(
    restaurant.cover_image_url
  );
  const [phone, setPhone] = useState(restaurant.phone ?? "");
  const [email, setEmail] = useState(restaurant.email ?? "");
  const [address1, setAddress1] = useState(restaurant.address_line1 ?? "");
  const [city, setCity] = useState(restaurant.city ?? "");
  const [state, setState] = useState(restaurant.state ?? "");
  const [postalCode, setPostalCode] = useState(restaurant.postal_code ?? "");
  const [isOpen, setIsOpen] = useState(restaurant.is_open);

  const [openingHours, setOpeningHours] = useState<OpeningHours>(() => {
    const initial: OpeningHours = {};
    for (const day of DAYS) {
      initial[day] = restaurant.opening_hours?.[day] ?? {
        open: "10:00",
        close: "22:30",
        closed: false,
      };
    }
    return initial;
  });

  const [currencyCode, setCurrencyCode] = useState(settings.currency_code);
  const [currencySymbol, setCurrencySymbol] = useState(
    settings.currency_symbol
  );
  const [gstin, setGstin] = useState(settings.gstin ?? "");
  const [taxRate, setTaxRate] = useState(String(settings.tax_rate_percent));
  const [serviceRate, setServiceRate] = useState(
    String(settings.service_charge_percent)
  );
  const [deliveryEnabled, setDeliveryEnabled] = useState(
    settings.delivery_enabled
  );
  const [deliveryCharge, setDeliveryCharge] = useState(
    String(settings.delivery_charge)
  );
  const [minDeliveryAmount, setMinDeliveryAmount] = useState(
    String(settings.min_delivery_order_amount)
  );
  const [dineInEnabled, setDineInEnabled] = useState(settings.dine_in_enabled);
  const [takeawayEnabled, setTakeawayEnabled] = useState(
    settings.takeaway_enabled
  );
  const [autoAccept, setAutoAccept] = useState(settings.auto_accept_orders);
  const [orderPrefix, setOrderPrefix] = useState(settings.order_prefix);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoice_prefix);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || null,
          logo_url: logoUrl || null,
          cover_image_url: coverUrl || null,
          phone: phone || null,
          email: email || null,
          address_line1: address1 || null,
          city: city || null,
          state: state || null,
          postal_code: postalCode || null,
          country: restaurant.country || "India",
          is_open: isOpen,
          opening_hours: openingHours,
          currency_code: currencyCode,
          currency_symbol: currencySymbol,
          gstin: gstin || null,
          tax_rate_percent: Number(taxRate),
          service_charge_percent: Number(serviceRate),
          delivery_enabled: deliveryEnabled,
          delivery_charge: Number(deliveryCharge),
          min_delivery_order_amount: Number(minDeliveryAmount),
          dine_in_enabled: dineInEnabled,
          takeaway_enabled: takeawayEnabled,
          auto_accept_orders: autoAccept,
          order_prefix: orderPrefix,
          invoice_prefix: invoicePrefix,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast({ title: "Settings saved", type: "success" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Restaurant Settings
          </h1>
          <p className="text-sm text-stone-500">
            Manage branding, contact info, taxes, delivery, and availability
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* General & Branding */}
      <Card>
        <CardHeader>
          <CardTitle>Restaurant Profile &amp; Branding</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-stone-50 border border-stone-200 p-4">
            <div>
              <p className="font-semibold text-sm text-stone-900">
                Accepting Customer Orders
              </p>
              <p className="text-xs text-stone-500">
                Toggle off to temporarily mark your restaurant as closed
              </p>
            </div>
            <input
              type="checkbox"
              checked={isOpen}
              onChange={(e) => setIsOpen(e.target.checked)}
              className="accent-amber-600 h-5 w-5 cursor-pointer"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Restaurant Name *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Storefront Slug</Label>
              <Input disabled value={`/${restaurant.slug}`} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Restaurant Logo</Label>
              <ImageUploader
                restaurantId={restaurant.id}
                folder="branding"
                value={logoUrl}
                onUploaded={(url) => setLogoUrl(url)}
                onClear={() => setLogoUrl(null)}
                label="Upload Logo"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Cover Banner Image</Label>
              <ImageUploader
                restaurantId={restaurant.id}
                folder="branding"
                value={coverUrl}
                onUploaded={(url) => setCoverUrl(url)}
                onClear={() => setCoverUrl(null)}
                label="Upload Cover"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contact & Address */}
      <Card>
        <CardHeader>
          <CardTitle>Contact &amp; Address</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Input
              value={address1}
              onChange={(e) => setAddress1(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>State / Postal Code</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
              />
              <Input
                placeholder="PIN"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing, GST & Order Modes */}
      <Card>
        <CardHeader>
          <CardTitle>Billing, Taxes &amp; Order Modes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Currency Code</Label>
              <Input
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Currency Symbol</Label>
              <Input
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tax / GST (%)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Service Charge (%)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={serviceRate}
                onChange={(e) => setServiceRate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>GSTIN (Optional)</Label>
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="29ABCDE1234F1Z5"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Delivery Charge ({currencySymbol})</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Min Delivery Order ({currencySymbol})</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={minDeliveryAmount}
                onChange={(e) => setMinDeliveryAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Order Prefix</Label>
              <Input
                value={orderPrefix}
                onChange={(e) => setOrderPrefix(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Invoice Prefix</Label>
              <Input
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={dineInEnabled}
                onChange={(e) => setDineInEnabled(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Enable Dine-in
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={takeawayEnabled}
                onChange={(e) => setTakeawayEnabled(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Enable Takeaway
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryEnabled}
                onChange={(e) => setDeliveryEnabled(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Enable Delivery
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={autoAccept}
                onChange={(e) => setAutoAccept(e.target.checked)}
                className="accent-amber-600 h-4 w-4"
              />
              Auto-accept Incoming Orders
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Opening Hours */}
      <Card>
        <CardHeader>
          <CardTitle>Opening Hours</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {DAYS.map((day) => {
            const h = openingHours[day];
            return (
              <div
                key={day}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2 text-sm"
              >
                <span className="w-28 font-medium capitalize text-stone-800">
                  {day}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    disabled={h.closed}
                    value={h.open}
                    onChange={(e) =>
                      setOpeningHours((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], open: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    disabled={h.closed}
                    value={h.close}
                    onChange={(e) =>
                      setOpeningHours((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], close: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(h.closed)}
                    onChange={(e) =>
                      setOpeningHours((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], closed: e.target.checked },
                      }))
                    }
                    className="accent-amber-600"
                  />
                  Closed
                </label>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </form>
  );
}
