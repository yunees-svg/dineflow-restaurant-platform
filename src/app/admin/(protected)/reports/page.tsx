import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ReportsDashboard } from "@/components/admin/reports-dashboard";
import type { Category, Order, OrderItem, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();

  const [
    { data: orders },
    { data: orderItems },
    { data: products },
    { data: categories },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("order_items")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .limit(3000),
    supabase
      .from("products")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id),
    supabase
      .from("categories")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id),
  ]);

  return (
    <ReportsDashboard
      orders={(orders ?? []) as Order[]}
      orderItems={(orderItems ?? []) as OrderItem[]}
      products={(products ?? []) as Product[]}
      categories={(categories ?? []) as Category[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
