import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import {
  modifierGroupSchema,
  modifierOptionSchema,
} from "@/lib/validators/schemas";

export async function GET() {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { data: groups, error } = await auth.supabase
    .from("modifier_groups")
    .select("*, modifier_options(*)")
    .eq("restaurant_id", auth.restaurantId)
    .order("display_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ groups });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();

  if (body.kind === "option") {
    const parsed = modifierOptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid option data" },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("modifier_options")
      .insert({
        restaurant_id: auth.restaurantId,
        ...parsed.data,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ option: data }, { status: 201 });
  }

  const parsed = modifierGroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid group data" },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("modifier_groups")
    .insert({
      restaurant_id: auth.restaurantId,
      ...parsed.data,
    })
    .select("*, modifier_options(*)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ group: data }, { status: 201 });
}
