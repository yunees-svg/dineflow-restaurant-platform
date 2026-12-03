import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TablesManager } from "@/components/admin/tables-manager";
import type { RestaurantTable } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminTablesPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();

  const { data: tables } = await supabase
    .from("restaurant_tables")
    .select("*")
    .eq("restaurant_id", ctx.restaurant.id)
    .order("table_number", { ascending: true });

  return (
    <TablesManager
      restaurantSlug={ctx.restaurant.slug}
      restaurantName={ctx.restaurant.name}
      initialTables={(tables ?? []) as RestaurantTable[]}
    />
  );
}
