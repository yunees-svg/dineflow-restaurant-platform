import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  Category,
  ModifierGroup,
  ModifierOption,
  Product,
  ProductImage,
  ProductVariant,
  ProductWithDetails,
  Restaurant,
  RestaurantSettings,
  RestaurantTable,
} from "@/types/database";

export interface PublicRestaurantData {
  restaurant: Restaurant;
  settings: RestaurantSettings;
  categories: Category[];
  products: ProductWithDetails[];
}

export const getPublicRestaurantBySlug = cache(async function getPublicRestaurantBySlug(
  slug: string
): Promise<PublicRestaurantData | null> {
  const supabase = await createServerSupabaseClient();

  const { data: restaurant, error: restError } = await supabase
    .from("restaurants")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (restError || !restaurant) {
    return null;
  }

  const [
    { data: settings },
    { data: categories },
    { data: products },
    { data: images },
    { data: variants },
    { data: productModifierLinks },
    { data: modifierGroups },
    { data: modifierOptions },
  ] = await Promise.all([
    supabase
      .from("restaurant_settings")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .single(),
    supabase
      .from("categories")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("products")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("product_images")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("product_variants")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("product_modifier_groups")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("modifier_groups")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("modifier_options")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("display_order", { ascending: true }),
  ]);

  const categoryMap = new Map<string, Category>(
    ((categories ?? []) as Category[]).map((c) => [c.id, c])
  );

  const imagesByProduct = new Map<string, ProductImage[]>();
  for (const img of (images ?? []) as ProductImage[]) {
    const arr = imagesByProduct.get(img.product_id) ?? [];
    arr.push(img);
    imagesByProduct.set(img.product_id, arr);
  }

  const variantsByProduct = new Map<string, ProductVariant[]>();
  for (const v of (variants ?? []) as ProductVariant[]) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push(v);
    variantsByProduct.set(v.product_id, arr);
  }

  const optionsByGroup = new Map<string, ModifierOption[]>();
  for (const opt of (modifierOptions ?? []) as ModifierOption[]) {
    const arr = optionsByGroup.get(opt.modifier_group_id) ?? [];
    arr.push(opt);
    optionsByGroup.set(opt.modifier_group_id, arr);
  }

  const groupMap = new Map<string, ModifierGroup>();
  for (const grp of (modifierGroups ?? []) as ModifierGroup[]) {
    groupMap.set(grp.id, {
      ...grp,
      modifier_options: optionsByGroup.get(grp.id) ?? [],
    });
  }

  const groupsByProduct = new Map<string, ModifierGroup[]>();
  for (const link of (productModifierLinks ?? []) as Array<{
    product_id: string;
    modifier_group_id: string;
  }>) {
    const grp = groupMap.get(link.modifier_group_id);
    if (grp) {
      const arr = groupsByProduct.get(link.product_id) ?? [];
      arr.push(grp);
      groupsByProduct.set(link.product_id, arr);
    }
  }

  const enrichedProducts: ProductWithDetails[] = ((products ?? []) as Product[])
    .filter((p) => categoryMap.has(p.category_id))
    .map((p) => ({
      ...p,
      category: categoryMap.get(p.category_id),
      product_images: imagesByProduct.get(p.id) ?? [],
      product_variants: variantsByProduct.get(p.id) ?? [],
      modifier_groups: groupsByProduct.get(p.id) ?? [],
    }));

  return {
    restaurant: restaurant as Restaurant,
    settings: settings as RestaurantSettings,
    categories: (categories ?? []) as Category[],
    products: enrichedProducts,
  };
});

export async function verifyPublicTable(
  restaurantId: string,
  tableCodeOrId: string
): Promise<RestaurantTable | null> {
  const supabase = await createServerSupabaseClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tableCodeOrId
    );

  const query = supabase
    .from("restaurant_tables")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("is_active", true);

  const { data } = isUuid
    ? await query.eq("id", tableCodeOrId).maybeSingle()
    : await query.eq("table_code", tableCodeOrId).maybeSingle();

  return (data as RestaurantTable | null) ?? null;
}
