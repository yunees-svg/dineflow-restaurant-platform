import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { categorySchema } from "@/lib/validators/schemas";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("categories")
    .select("*")
    .eq("restaurant_id", auth.restaurantId)
    .order("display_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ categories: data });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category data" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("categories")
    .insert({
      restaurant_id: auth.restaurantId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      image_url: parsed.data.image_url || null,
      display_order: parsed.data.display_order,
      is_active: parsed.data.is_active,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ category: data }, { status: 201 });
}
