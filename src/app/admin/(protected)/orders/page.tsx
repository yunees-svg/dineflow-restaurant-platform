import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { OrdersManager } from "@/components/admin/orders-manager";
import type { OrderWithDetails } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const ctx = await getAdminContext();
  const supabase = await createServerSupabaseClient();

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "*, order_items(*, order_item_modifiers(*)), order_status_history(*), payments(*)"
    )
    .eq("restaurant_id", ctx.restaurant.id)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <OrdersManager
      restaurantId={ctx.restaurant.id}
      initialOrders={(orders ?? []) as OrderWithDetails[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
