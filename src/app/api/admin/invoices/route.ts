import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager", "staff"]);
  if (!auth.ok) return auth.response;

  const { order_id } = await request.json();
  if (!order_id) {
    return NextResponse.json(
      { error: "order_id is required" },
      { status: 400 }
    );
  }

  // Return existing invoice if already issued
  const { data: existing } = await auth.supabase
    .from("invoices")
    .select("*")
    .eq("order_id", order_id)
    .eq("restaurant_id", auth.restaurantId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ invoice: existing });
  }

  const [{ data: order }, { data: restaurant }, { data: settings }] =
    await Promise.all([
      auth.supabase
        .from("orders")
        .select("*")
        .eq("id", order_id)
        .eq("restaurant_id", auth.restaurantId)
        .single(),
      auth.supabase
        .from("restaurants")
        .select("*")
        .eq("id", auth.restaurantId)
        .single(),
      auth.supabase
        .from("restaurant_settings")
        .select("*")
        .eq("restaurant_id", auth.restaurantId)
        .single(),
    ]);

  if (!order || !restaurant) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const prefix = settings?.invoice_prefix || "INV";
  const invoiceNumber = `${prefix}-${new Date()
    .toISOString()
    .slice(2, 10)
    .replace(/-/g, "")}-${order.order_number.slice(-5)}`;

  const addressSnapshot = [
    restaurant.address_line1,
    restaurant.address_line2,
    restaurant.city,
    restaurant.state,
    restaurant.postal_code,
  ]
    .filter(Boolean)
    .join(", ");

  const { data: invoice, error } = await auth.supabase
    .from("invoices")
    .insert({
      restaurant_id: auth.restaurantId,
      order_id: order.id,
      invoice_number: invoiceNumber,
      gstin_snapshot: settings?.gstin || null,
      restaurant_name_snapshot: restaurant.name,
      restaurant_address_snapshot: addressSnapshot || null,
      customer_name_snapshot: order.customer_name,
      customer_phone_snapshot: order.customer_phone,
      subtotal: order.subtotal,
      tax_rate: settings?.tax_rate_percent ?? 0,
      tax_amount: order.tax_amount,
      service_charge_amount: order.service_charge_amount,
      delivery_charge_amount: order.delivery_charge_amount,
      discount_amount: order.discount_amount,
      grand_total: order.grand_total,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ invoice }, { status: 201 });
}
