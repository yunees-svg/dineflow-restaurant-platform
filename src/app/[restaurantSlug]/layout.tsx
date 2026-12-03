import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { CartProvider } from "@/components/customer/cart-provider";
import { StorefrontHeader } from "@/components/customer/storefront-header";

export default async function RestaurantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ restaurantSlug: string }>;
}) {
  const { restaurantSlug } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  return (
    <CartProvider restaurantSlug={data.restaurant.slug}>
      <div className="min-h-screen flex flex-col bg-stone-50">
        <Suspense fallback={<div className="h-16 border-b border-stone-200 bg-white" />}>
          <StorefrontHeader
            restaurant={data.restaurant}
            settings={data.settings}
          />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
          <div className="mx-auto max-w-6xl px-4">
            <p>
              {data.restaurant.name}
              {data.restaurant.address_line1 ? ` • ${data.restaurant.address_line1}` : ""}
              {data.restaurant.city ? `, ${data.restaurant.city}` : ""}
              {data.restaurant.phone ? ` • ${data.restaurant.phone}` : ""}
            </p>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}
