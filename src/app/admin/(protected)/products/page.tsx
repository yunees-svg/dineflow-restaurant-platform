import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ProductsManager,
  type AdminProductRow,
} from "@/components/admin/products-manager";
import type { Category, ModifierGroup } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();

  const [{ data: products }, { data: categories }, { data: modifierGroups }] =
    await Promise.all([
      supabase
        .from("products")
        .select(
          "*, product_images(*), product_variants(*), product_modifier_groups(modifier_group_id)"
        )
        .eq("restaurant_id", ctx.restaurant.id)
        .order("display_order", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .eq("restaurant_id", ctx.restaurant.id)
        .order("display_order", { ascending: true }),
      supabase
        .from("modifier_groups")
        .select("*")
        .eq("restaurant_id", ctx.restaurant.id)
        .order("display_order", { ascending: true }),
    ]);

  return (
    <ProductsManager
      restaurantId={ctx.restaurant.id}
      initialProducts={(products ?? []) as AdminProductRow[]}
      categories={(categories ?? []) as Category[]}
      modifierGroups={(modifierGroups ?? []) as ModifierGroup[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
