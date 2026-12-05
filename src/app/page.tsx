import Link from "next/link";
import { Suspense } from "react";
import { UtensilsCrossed, ShieldCheck, MapPin, Phone } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { CartProvider } from "@/components/customer/cart-provider";
import { StorefrontHeader } from "@/components/customer/storefront-header";
import { MenuExplorer } from "@/components/customer/menu-explorer";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category, q } = await searchParams;
  let primarySlug: string | null = null;
  let dbErrorMessage: string | null = null;

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("restaurants")
      .select("slug")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1);

    if (error) {
      dbErrorMessage = error.message;
    } else if (data && data.length > 0) {
      primarySlug = data[0].slug;
    }
  } catch (err) {
    dbErrorMessage =
      err instanceof Error ? err.message : "Database connection error";
  }

  const restaurantData = primarySlug
    ? await getPublicRestaurantBySlug(primarySlug)
    : null;

  if (!restaurantData) {
    return (
      <div className="min-h-screen flex flex-col bg-stone-50">
        <header className="border-b border-stone-200 bg-white sticky top-0 z-30">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-bold text-xl text-stone-900"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
                <UtensilsCrossed className="h-5 w-5" />
              </span>
              <span>Food Menu</span>
            </Link>
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100"
            >
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              <span>Admin</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-xs">
            <UtensilsCrossed className="h-10 w-10 text-amber-600 mx-auto" />
            <h1 className="mt-4 text-xl font-bold text-stone-900">
              {dbErrorMessage
                ? "Database Setup Needed"
                : "No Menu Published Yet"}
            </h1>
            <p className="mt-2 text-sm text-stone-600">
              {dbErrorMessage
                ? dbErrorMessage
                : "Sign in to Admin to add your restaurant, food items, and combos."}
            </p>
            <Link
              href="/admin/login"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <ShieldCheck className="h-4 w-4" />
              Open Admin
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { restaurant, settings, categories, products } = restaurantData;

  return (
    <CartProvider restaurantSlug={restaurant.slug}>
      <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
        <Suspense
          fallback={<div className="h-16 border-b border-stone-200 bg-white" />}
        >
          <StorefrontHeader
            restaurant={restaurant}
            settings={settings}
            isRootHome
          />
        </Suspense>

        {/* Deep Pine Restaurant Hero Banner */}
        <section className="relative overflow-hidden bg-[#101E18] text-white">
          {restaurant.cover_image_url && (
            <img
              src={restaurant.cover_image_url}
              alt={restaurant.name}
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
          )}
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    restaurant.is_open
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                      : "bg-red-500/20 text-red-200 border border-red-400/30"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      restaurant.is_open ? "bg-emerald-400 animate-pulse" : "bg-red-400"
                    }`}
                  />
                  {restaurant.is_open ? "Open for Orders" : "Currently Closed"}
                </span>
                {settings?.dine_in_enabled && (
                  <Badge variant="outline" className="border-white/20 text-stone-200 bg-white/10">
                    Dine-in
                  </Badge>
                )}
                {settings?.takeaway_enabled && (
                  <Badge variant="outline" className="border-white/20 text-stone-200 bg-white/10">
                    Takeaway
                  </Badge>
                )}
                {settings?.delivery_enabled && (
                  <Badge variant="outline" className="border-white/20 text-stone-200 bg-white/10">
                    Delivery
                  </Badge>
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                {restaurant.name}
              </h1>
              {restaurant.description && (
                <p className="text-sm sm:text-base text-stone-200 max-w-2xl leading-relaxed">
                  {restaurant.description}
                </p>
              )}

              <div className="pt-1 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-stone-300">
                {(restaurant.address_line1 || restaurant.city) && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" />
                    {[restaurant.address_line1, restaurant.city]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                {restaurant.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-amber-400" />
                    {restaurant.phone}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Live Food Menu */}
        <main className="flex-1">
          <MenuExplorer
            restaurant={restaurant}
            settings={settings}
            categories={categories}
            products={products}
            initialCategory={category || "all"}
            initialQuery={q || ""}
          />
        </main>
      </div>
    </CartProvider>
  );
}
