import { notFound } from "next/navigation";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { createAdminClient } from "@/lib/supabase/server";
import { OrderTracker } from "@/components/customer/order-tracker";
import type { OrderWithDetails } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ restaurantSlug: string; orderId: string }>;
}) {
  const { restaurantSlug, orderId } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select(
      "*, order_items(*, order_item_modifiers(*)), order_status_history(*)"
    )
    .eq("id", orderId)
    .eq("restaurant_id", data.restaurant.id)
    .single();

  if (error || !order) {
    notFound();
  }

  return (
    <OrderTracker
      initialOrder={order as OrderWithDetails}
      restaurantSlug={data.restaurant.slug}
      restaurantName={data.restaurant.name}
      currencySymbol={data.settings?.currency_symbol || "₹"}
    />
  );
}
