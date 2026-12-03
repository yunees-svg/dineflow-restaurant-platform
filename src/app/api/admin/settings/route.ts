import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { restaurantSettingsUpdateSchema } from "@/lib/validators/schemas";

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = restaurantSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings data" },
      { status: 400 }
    );
  }

  const d = parsed.data;

  const [{ error: restErr }, { error: setErr }] = await Promise.all([
    auth.supabase
      .from("restaurants")
      .update({
        name: d.name,
        description: d.description || null,
        logo_url: d.logo_url || null,
        cover_image_url: d.cover_image_url || null,
        phone: d.phone || null,
        email: d.email || null,
        address_line1: d.address_line1 || null,
        address_line2: d.address_line2 || null,
        city: d.city || null,
        state: d.state || null,
        postal_code: d.postal_code || null,
        country: d.country,
        is_open: d.is_open,
        opening_hours: d.opening_hours,
      })
      .eq("id", auth.restaurantId),
    auth.supabase
      .from("restaurant_settings")
      .update({
        currency_code: d.currency_code,
        currency_symbol: d.currency_symbol,
        gstin: d.gstin || null,
        tax_rate_percent: d.tax_rate_percent,
        service_charge_percent: d.service_charge_percent,
        delivery_enabled: d.delivery_enabled,
        delivery_charge: d.delivery_charge,
        min_delivery_order_amount: d.min_delivery_order_amount,
        dine_in_enabled: d.dine_in_enabled,
        takeaway_enabled: d.takeaway_enabled,
        auto_accept_orders: d.auto_accept_orders,
        invoice_prefix: d.invoice_prefix,
        order_prefix: d.order_prefix,
      })
      .eq("restaurant_id", auth.restaurantId),
  ]);

  if (restErr || setErr) {
    return NextResponse.json(
      { error: restErr?.message || setErr?.message || "Update failed" },
      { status: 400 }
    );
  }

  return NextResponse.json({ updated: true });
}
