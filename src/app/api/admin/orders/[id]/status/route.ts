import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { orderStatusUpdateSchema } from "@/lib/validators/schemas";
import { canTransitionOrderStatus } from "@/lib/utils";
import type { OrderStatus } from "@/types/database";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager", "staff", "kitchen"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json();
  const parsed = orderStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid status update" },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchErr } = await auth.supabase
    .from("orders")
    .select("id, status, restaurant_id")
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const fromStatus = existing.status as OrderStatus;
  const toStatus = parsed.data.status;

  if (!canTransitionOrderStatus(fromStatus, toStatus)) {
    return NextResponse.json(
      {
        error: `Invalid status transition from "${fromStatus}" to "${toStatus}"`,
      },
      { status: 409 }
    );
  }

  const updatePayload: Record<string, unknown> = { status: toStatus };
  if (toStatus === "rejected" && parsed.data.rejection_reason) {
    updatePayload.rejection_reason = parsed.data.rejection_reason;
  }

  const { data: updated, error: updateErr } = await auth.supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .select(
      "*, order_items(*, order_item_modifiers(*)), order_status_history(*), payments(*)"
    )
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  await auth.supabase.from("order_status_history").insert({
    restaurant_id: auth.restaurantId,
    order_id: id,
    from_status: fromStatus,
    to_status: toStatus,
    changed_by: auth.userId,
    note: parsed.data.note || parsed.data.rejection_reason || null,
  });

  return NextResponse.json({ order: updated });
}
