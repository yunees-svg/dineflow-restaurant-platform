import { getAdminContext } from "@/lib/auth/restaurant-context";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CustomizationsManager } from "@/components/admin/customizations-manager";
import type { ModifierGroup } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminCustomizationsPage() {
  const ctx = await getAdminContext(["owner", "manager"]);
  const supabase = await createServerSupabaseClient();

  const { data: groups } = await supabase
    .from("modifier_groups")
    .select("*, modifier_options(*)")
    .eq("restaurant_id", ctx.restaurant.id)
    .order("display_order", { ascending: true });

  return (
    <CustomizationsManager
      initialGroups={(groups ?? []) as ModifierGroup[]}
      currencySymbol={ctx.settings?.currency_symbol || "₹"}
    />
  );
}
