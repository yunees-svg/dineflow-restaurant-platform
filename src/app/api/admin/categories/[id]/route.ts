import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { categorySchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json();
  const parsed = categorySchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category data" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("categories")
    .update(parsed.data)
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ category: data });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;

  const { count } = await auth.supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id)
    .eq("restaurant_id", auth.restaurantId);

  if ((count ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          "Cannot delete category because it still contains products. Reassign or delete those products first.",
      },
      { status: 409 }
    );
  }

  const { error } = await auth.supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
