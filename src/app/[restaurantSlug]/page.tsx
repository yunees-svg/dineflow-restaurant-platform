import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MapPin,
  Phone,
  Clock,
  Search,
  ArrowRight,
  UtensilsCrossed,
} from "lucide-react";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { formatCurrency } from "@/lib/utils";
import { DietaryBadge } from "@/components/shared/dietary-badge";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function RestaurantLandingPage({
  params,
}: {
  params: Promise<{ restaurantSlug: string }>;
}) {
  const { restaurantSlug } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  const { restaurant, settings, categories, products } = data;
  const currency = settings?.currency_symbol || "₹";
  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 6);
  const openingDays = Object.entries(restaurant.opening_hours || {});

  return (
    <div className="pb-16">
      {/* Hero / Cover Banner */}
      <section className="relative bg-stone-900 text-white">
        {restaurant.cover_image_url && (
          <img
            src={restaurant.cover_image_url}
            alt={restaurant.name}
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        )}
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                <Badge variant={restaurant.is_open ? "success" : "destructive"}>
                  {restaurant.is_open ? "Open for Orders" : "Currently Closed"}
                </Badge>
                {settings?.dine_in_enabled && (
                  <Badge variant="secondary">Dine-in</Badge>
                )}
                {settings?.takeaway_enabled && (
                  <Badge variant="secondary">Takeaway</Badge>
                )}
                {settings?.delivery_enabled && (
                  <Badge variant="secondary">Delivery</Badge>
                )}
              </div>

              <h1 className="mt-4 text-3xl sm:text-5xl font-bold tracking-tight">
                {restaurant.name}
              </h1>
              {restaurant.description && (
                <p className="mt-3 text-stone-200 text-base sm:text-lg leading-relaxed">
                  {restaurant.description}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-200">
                {(restaurant.address_line1 || restaurant.city) && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-amber-400" />
                    {[restaurant.address_line1, restaurant.city]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                {restaurant.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-4 w-4 text-amber-400" />
                    {restaurant.phone}
                  </span>
                )}
              </div>
            </div>

            <Link
              href={`/${restaurant.slug}/menu`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg hover:bg-amber-700 shrink-0"
            >
              Explore Full Menu
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Search bar */}
          <form
            action={`/${restaurant.slug}/menu`}
            method="GET"
            className="mt-8 max-w-xl"
          >
            <div className="relative flex items-center">
              <Search className="absolute left-4 h-4 w-4 text-stone-400" />
              <input
                type="search"
                name="q"
                placeholder={`Search ${restaurant.name} menu...`}
                className="w-full rounded-xl bg-white/95 pl-11 pr-28 py-3 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                className="absolute right-2 rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Categories Section */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 mt-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-stone-900">Browse Categories</h2>
          <Link
            href={`/${restaurant.slug}/menu`}
            className="text-sm font-semibold text-amber-700 hover:underline"
          >
            View all
          </Link>
        </div>

        {categories.length === 0 ? (
          <p className="text-sm text-stone-500">
            No categories configured yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/${restaurant.slug}/menu?category=${cat.id}`}
                className="group rounded-2xl border border-stone-200 bg-white p-3 text-center hover:border-amber-500 hover:shadow-sm transition-all"
              >
                <div className="aspect-square rounded-xl bg-stone-100 overflow-hidden mb-2.5">
                  {cat.image_url ? (
                    <img
                      src={cat.image_url}
                      alt={cat.name}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-stone-300">
                      <UtensilsCrossed className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <p className="text-sm font-semibold text-stone-900 truncate">
                  {cat.name}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Products */}
      {featuredProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 mt-12">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold text-stone-900">Featured Dishes</h2>
            <Link
              href={`/${restaurant.slug}/menu`}
              className="text-sm font-semibold text-amber-700 hover:underline"
            >
              Order from menu
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => {
              const imgUrl =
                product.product_images.find((i) => i.is_primary)?.image_url ??
                product.product_images[0]?.image_url;
              return (
                <Link
                  key={product.id}
                  href={`/${restaurant.slug}/product/${product.id}`}
                  className="group rounded-2xl border border-stone-200 bg-white overflow-hidden hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="h-44 bg-stone-100 overflow-hidden">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={product.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-stone-300">
                        <UtensilsCrossed className="h-9 w-9" />
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center gap-2">
                      <DietaryBadge type={product.dietary_type} />
                      <span className="text-xs text-stone-500">
                        {product.category?.name}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-bold text-stone-900 group-hover:text-amber-700">
                      {product.name}
                    </h3>
                    {product.description && (
                      <p className="mt-1 text-xs text-stone-600 line-clamp-2 flex-1">
                        {product.description}
                      </p>
                    )}
                    <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between">
                      <span className="font-bold text-stone-900">
                        {formatCurrency(product.base_price, currency)}
                      </span>
                      <span className="text-xs font-semibold text-amber-700">
                        Customize &amp; Add →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Opening Hours */}
      {openingDays.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 mt-12">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              Opening Hours
            </h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {openingDays.map(([day, hours]) => (
                <div
                  key={day}
                  className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-sm"
                >
                  <span className="font-medium capitalize text-stone-800">
                    {day}
                  </span>
                  <span className="text-stone-600">
                    {hours.closed ? "Closed" : `${hours.open} – ${hours.close}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
