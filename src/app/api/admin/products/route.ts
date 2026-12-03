import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/restaurant-context";
import { productSchema } from "@/lib/validators/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(["owner", "manager"]);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product data" },
      { status: 400 }
    );
  }

  const { data: product, error } = await auth.supabase
    .from("products")
    .insert({
      restaurant_id: auth.restaurantId,
      ...parsed.data,
    })
    .select()
    .single();

  if (error || !product) {
    return NextResponse.json(
      { error: error?.message || "Failed to create product" },
      { status: 400 }
    );
  }

  // Optional images
  if (Array.isArray(body.images) && body.images.length > 0) {
    await auth.supabase.from("product_images").insert(
      body.images.map(
        (
          img: { image_url: string; storage_path: string },
          idx: number
        ) => ({
          restaurant_id: auth.restaurantId,
          product_id: product.id,
          image_url: img.image_url,
          storage_path: img.storage_path,
          is_primary: idx === 0,
          display_order: idx,
        })
      )
    );
  }

  // Optional variants
  if (Array.isArray(body.variants) && body.variants.length > 0) {
    await auth.supabase.from("product_variants").insert(
      body.variants.map(
        (
          v: { name: string; price_delta: number; is_available?: boolean },
          idx: number
        ) => ({
          restaurant_id: auth.restaurantId,
          product_id: product.id,
          name: v.name,
          price_delta: Number(v.price_delta || 0),
          is_default: idx === 0,
          is_available: v.is_available ?? true,
          display_order: idx,
        })
      )
    );
  }

  // Optional modifier group IDs
  if (
    Array.isArray(body.modifier_group_ids) &&
    body.modifier_group_ids.length > 0
  ) {
    await auth.supabase.from("product_modifier_groups").insert(
      body.modifier_group_ids.map((gid: string, idx: number) => ({
        restaurant_id: auth.restaurantId,
        product_id: product.id,
        modifier_group_id: gid,
        display_order: idx,
      }))
    );
  }

  const { data: fullProduct } = await auth.supabase
    .from("products")
    .select(
      "*, product_images(*), product_variants(*), product_modifier_groups(modifier_group_id)"
    )
    .eq("id", product.id)
    .single();

  return NextResponse.json({ product: fullProduct }, { status: 201 });
}
