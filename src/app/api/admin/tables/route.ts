import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { tableSchema } from "@/lib/validators/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = tableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid table data" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("restaurant_tables")
    .insert({
      restaurant_id: auth.restaurantId,
      ...parsed.data,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ table: data }, { status: 201 });
}
