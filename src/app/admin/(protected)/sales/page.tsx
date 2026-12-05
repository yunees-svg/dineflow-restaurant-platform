import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SalesOverview } from "@/components/admin/sales-overview";
import type { Order, OrderItem } from "@/types/database";

export const dynamic = "force-dynamic";

function getSalesWindowStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - 35);
  return d.toISOString();
}

export default async function AdminSalesPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();
  const since = getSalesWindowStart();

  const [{ data: orders }, { data: orderItems }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, status, grand_total, created_at")
      .eq("restaurant_id", ctx.restaurant.id)
      .gte("created_at", since)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_items")
      .select("order_id, product_name_snapshot, quantity, line_total")
      .eq("restaurant_id", ctx.restaurant.id)
      .gte("created_at", since),
  ]);

  return (
    <SalesOverview
      orders={(orders ?? []) as Order[]}
      orderItems={(orderItems ?? []) as OrderItem[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
