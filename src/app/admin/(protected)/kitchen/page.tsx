import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { KitchenDisplay } from "@/components/admin/kitchen-display";
import type { OrderWithDetails } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminKitchenPage() {
  const ctx = await getAdminContext();
  const supabase = await createServerSupabaseClient();

  const { data: orders } = await supabase
    .from("orders")
    .select("*, order_items(*, order_item_modifiers(*))")
    .eq("restaurant_id", ctx.restaurant.id)
    .in("status", ["pending", "accepted", "preparing", "ready"])
    .order("created_at", { ascending: true });

  return (
    <KitchenDisplay
      restaurantId={ctx.restaurant.id}
      initialOrders={(orders ?? []) as OrderWithDetails[]}
    />
  );
}
