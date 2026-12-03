import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  PaymentsManager,
  type PaymentWithOrder,
} from "@/components/admin/payments-manager";
import type { Order } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const ctx = await getAdminContext(["owner", "manager", "staff"]);
  const supabase = await createServerSupabaseClient();

  const [{ data: payments }, { data: orders }] = await Promise.all([
    supabase
      .from("payments")
      .select("*, orders(order_number, customer_name)")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("orders")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <PaymentsManager
      initialPayments={(payments ?? []) as PaymentWithOrder[]}
      orders={(orders ?? []) as Order[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
