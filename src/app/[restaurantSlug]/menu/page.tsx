import { notFound } from "next/navigation";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { MenuExplorer } from "@/components/customer/menu-explorer";

export const dynamic = "force-dynamic";

export default async function RestaurantMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string }>;
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { restaurantSlug } = await params;
  const { category, q } = await searchParams;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  return (
    <MenuExplorer
      restaurant={data.restaurant}
      settings={data.settings}
      categories={data.categories}
      products={data.products}
      initialCategory={category || "all"}
      initialQuery={q || ""}
    />
  );
}
