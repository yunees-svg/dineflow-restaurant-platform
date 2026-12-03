import { notFound } from "next/navigation";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { CheckoutView } from "@/components/customer/checkout-view";
import type { RestaurantTable } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ restaurantSlug: string }>;
}) {
  const { restaurantSlug } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const { data: tables } = await supabase
    .from("restaurant_tables")
    .select("*")
    .eq("restaurant_id", data.restaurant.id)
    .eq("is_active", true)
    .order("table_number", { ascending: true });

  return (
    <CheckoutView
      restaurant={data.restaurant}
      settings={data.settings}
      tables={(tables ?? []) as RestaurantTable[]}
    />
  );
}
