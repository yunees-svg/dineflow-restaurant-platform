import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DashboardOverview } from "@/components/admin/dashboard-overview";
import type { Order, OrderItem } from "@/types/database";

export const dynamic = "force-dynamic";

function getDashboardWindowStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - 35);
  return d.toISOString();
}

export default async function AdminDashboardPage() {
  const ctx = await getAdminContext();
  const supabase = await createServerSupabaseClient();

  const since = getDashboardWindowStart();

  const [{ data: orders }, { data: orderItems }] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .gte("created_at", since)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_items")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .gte("created_at", since),
  ]);

  return (
    <DashboardOverview
      orders={(orders ?? []) as Order[]}
      orderItems={(orderItems ?? []) as OrderItem[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
