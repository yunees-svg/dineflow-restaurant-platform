import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import {
  modifierGroupSchema,
  modifierOptionSchema,
} from "@/lib/validators/schemas";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const kind = request.nextUrl.searchParams.get("kind");
  const body = await request.json();

  if (kind === "option") {
    const parsed = modifierOptionSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid option data" },
        { status: 400 }
      );
    }
    const { data, error } = await auth.supabase
      .from("modifier_options")
      .update(parsed.data)
      .eq("id", id)
      .eq("restaurant_id", auth.restaurantId)
      .select()
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ option: data });
  }

  const parsed = modifierGroupSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid group data" },
      { status: 400 }
    );
  }
  const { data, error } = await auth.supabase
    .from("modifier_groups")
    .update(parsed.data)
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .select("*, modifier_options(*)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ group: data });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const kind = request.nextUrl.searchParams.get("kind");
  const table = kind === "option" ? "modifier_options" : "modifier_groups";

  const { error } = await auth.supabase
    .from(table)
    .delete()
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
