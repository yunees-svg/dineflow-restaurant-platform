import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CategoriesManager } from "@/components/admin/categories-manager";
import type { Category } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .eq("restaurant_id", ctx.restaurant.id)
    .order("display_order", { ascending: true });

  return (
    <CategoriesManager
      restaurantId={ctx.restaurant.id}
      initialCategories={(categories ?? []) as Category[]}
    />
  );
}
