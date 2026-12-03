import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { tableSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json();
  const parsed = tableSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid table data" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("restaurant_tables")
    .update(parsed.data)
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ table: data });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;

  const { count } = await auth.supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("table_id", id)
    .eq("restaurant_id", auth.restaurantId)
    .in("status", ["pending", "accepted", "preparing", "ready"]);

  if ((count ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          "Cannot delete table while it has active/open orders. Complete or cancel those orders first.",
      },
      { status: 409 }
    );
  }

  const { error } = await auth.supabase
    .from("restaurant_tables")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
