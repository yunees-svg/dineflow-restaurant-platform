import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params;
  const restaurantId = request.nextUrl.searchParams.get("restaurantId");

  if (!restaurantId) {
    return NextResponse.json(
      { error: "restaurantId is required" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select(
      "id, restaurant_id, order_number, order_type, status, payment_status, payment_method, customer_name, customer_phone, delivery_address, table_number_snapshot, special_instructions, subtotal, tax_amount, service_charge_amount, delivery_charge_amount, discount_amount, grand_total, rejection_reason, created_at, updated_at, order_items(*, order_item_modifiers(*)), order_status_history(id, from_status, to_status, note, created_at)"
    )
    .eq("id", orderId)
    .eq("restaurant_id", restaurantId)
    .single();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}
