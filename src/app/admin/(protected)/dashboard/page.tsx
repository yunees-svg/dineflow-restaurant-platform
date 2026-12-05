import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DashboardOverview } from "@/components/admin/dashboard-overview";
import type { Order } from "@/types/database";

export const dynamic = "force-dynamic";

function getDashboardWindowStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}

export default async function AdminDashboardPage() {
  const ctx = await getAdminContext();
  const supabase = await createServerSupabaseClient();

  const since = getDashboardWindowStart();

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, order_type, table_number_snapshot, status, grand_total, created_at"
    )
    .eq("restaurant_id", ctx.restaurant.id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <DashboardOverview
      orders={(orders ?? []) as Order[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
