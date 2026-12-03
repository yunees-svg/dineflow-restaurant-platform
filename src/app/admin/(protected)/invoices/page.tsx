import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { InvoicesManager } from "@/components/admin/invoices-manager";
import type { Invoice, OrderWithDetails } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminInvoicesPage() {
  const ctx = await getAdminContext(["owner", "manager", "staff"]);
  const supabase = await createServerSupabaseClient();

  const [{ data: invoices }, { data: orders }] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("issued_at", { ascending: false })
      .limit(100),
    supabase
      .from("orders")
      .select("*, order_items(*, order_item_modifiers(*))")
      .eq("restaurant_id", ctx.restaurant.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <InvoicesManager
      initialInvoices={(invoices ?? []) as Invoice[]}
      orders={(orders ?? []) as OrderWithDetails[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
