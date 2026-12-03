import { notFound } from "next/navigation";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { CartView } from "@/components/customer/cart-view";

export const dynamic = "force-dynamic";

export default async function CartPage({
  params,
}: {
  params: Promise<{ restaurantSlug: string }>;
}) {
  const { restaurantSlug } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  return (
    <CartView
      restaurant={data.restaurant}
      settings={data.settings}
      products={data.products}
    />
  );
}
