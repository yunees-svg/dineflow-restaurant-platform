import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { productSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json();

  // Quick toggle or full update
  const parsed = productSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product data" },
      { status: 400 }
    );
  }

  if (Object.keys(parsed.data).length > 0) {
    const { error } = await auth.supabase
      .from("products")
      .update(parsed.data)
      .eq("id", id)
      .eq("restaurant_id", auth.restaurantId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  if (Array.isArray(body.images)) {
    await auth.supabase
      .from("product_images")
      .delete()
      .eq("product_id", id)
      .eq("restaurant_id", auth.restaurantId);

    if (body.images.length > 0) {
      await auth.supabase.from("product_images").insert(
        body.images.map(
          (
            img: { image_url: string; storage_path: string },
            idx: number
          ) => ({
            restaurant_id: auth.restaurantId,
            product_id: id,
            image_url: img.image_url,
            storage_path: img.storage_path,
            is_primary: idx === 0,
            display_order: idx,
          })
        )
      );
    }
  }

  if (Array.isArray(body.variants)) {
    await auth.supabase
      .from("product_variants")
      .delete()
      .eq("product_id", id)
      .eq("restaurant_id", auth.restaurantId);

    if (body.variants.length > 0) {
      await auth.supabase.from("product_variants").insert(
        body.variants.map(
          (
            v: { name: string; price_delta: number; is_available?: boolean },
            idx: number
          ) => ({
            restaurant_id: auth.restaurantId,
            product_id: id,
            name: v.name,
            price_delta: Number(v.price_delta || 0),
            is_default: idx === 0,
            is_available: v.is_available ?? true,
            display_order: idx,
          })
        )
      );
    }
  }

  if (Array.isArray(body.modifier_group_ids)) {
    await auth.supabase
      .from("product_modifier_groups")
      .delete()
      .eq("product_id", id)
      .eq("restaurant_id", auth.restaurantId);

    if (body.modifier_group_ids.length > 0) {
      await auth.supabase.from("product_modifier_groups").insert(
        body.modifier_group_ids.map((gid: string, idx: number) => ({
          restaurant_id: auth.restaurantId,
          product_id: id,
          modifier_group_id: gid,
          display_order: idx,
        }))
      );
    }
  }

  const { data: fullProduct, error: fetchError } = await auth.supabase
    .from("products")
    .select(
      "*, product_images(*), product_variants(*), product_modifier_groups(modifier_group_id)"
    )
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 400 });
  }
  return NextResponse.json({ product: fullProduct });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const { error } = await auth.supabase
    .from("products")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", auth.restaurantId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
