import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("orders")
    .select(
      "*, order_items(*, order_item_modifiers(*)), order_status_history(*), payments(*)"
    )
    .eq("restaurant_id", auth.restaurantId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ orders: data });
}
