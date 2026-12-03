import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { paymentRecordSchema } from "@/lib/validators/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager", "staff"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = paymentRecordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment payload" },
      { status: 400 }
    );
  }

  const { data: order, error: orderErr } = await auth.supabase
    .from("orders")
    .select("id, grand_total, restaurant_id")
    .eq("id", parsed.data.order_id)
    .eq("restaurant_id", auth.restaurantId)
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const { data: payment, error: payErr } = await auth.supabase
    .from("payments")
    .insert({
      restaurant_id: auth.restaurantId,
      order_id: order.id,
      amount: parsed.data.amount,
      payment_method: parsed.data.payment_method,
      payment_status: parsed.data.payment_status,
      provider: "manual",
      transaction_reference: parsed.data.transaction_reference || null,
      notes: parsed.data.notes || null,
      recorded_by: auth.userId,
      paid_at:
        parsed.data.payment_status === "paid" ? new Date().toISOString() : null,
    })
    .select("*, orders(order_number, customer_name)")
    .single();

  if (payErr) {
    return NextResponse.json({ error: payErr.message }, { status: 400 });
  }

  // Sync order's payment_status
  await auth.supabase
    .from("orders")
    .update({ payment_status: parsed.data.payment_status })
    .eq("id", order.id)
    .eq("restaurant_id", auth.restaurantId);

  return NextResponse.json({ payment }, { status: 201 });
}
