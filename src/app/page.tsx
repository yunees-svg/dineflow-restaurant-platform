import Link from "next/link";
import { UtensilsCrossed, ArrowRight, Store, ShieldCheck, QrCode, ChefHat } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Restaurant } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let restaurants: Restaurant[] = [];
  let configError = false;

  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("restaurants")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(12);
    restaurants = (data ?? []) as Restaurant[];
  } catch {
    configError = true;
  }

  return (
    <div className="min-h-screen flex flex-col bg-stone-50">
      <header className="border-b border-stone-200 bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-stone-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
              <UtensilsCrossed className="h-5 w-5" />
            </span>
            <span>DineFlow</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/login"
              className="text-sm font-medium text-stone-700 hover:text-stone-900 px-3 py-2 rounded-lg hover:bg-stone-100"
            >
              Staff Login
            </Link>
            <Link
              href="/admin/register"
              className="text-sm font-medium bg-amber-600 text-white hover:bg-amber-700 px-4 py-2 rounded-lg shadow-sm"
            >
              Register Restaurant
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              <QrCode className="h-3.5 w-3.5" />
              QR Dine-In • Takeaway • Delivery • Kitchen Display
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-stone-900">
              Modern Digital Ordering &amp; Restaurant Operations
            </h1>
            <p className="mt-4 text-lg text-stone-600 leading-relaxed">
              Browse live restaurant menus, customize every dish with variants and add-ons,
              order from your table via QR code, and manage kitchen tickets, billing, and analytics in real time.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/admin/register"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-amber-700"
              >
                Launch Your Restaurant
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-100"
              >
                Open Admin Dashboard
              </Link>
            </div>
          </div>

          <div className="mt-14 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <QrCode className="h-6 w-6 text-amber-600" />
              <h3 className="mt-3 font-semibold text-stone-900">QR Table Ordering</h3>
              <p className="mt-1.5 text-sm text-stone-600">
                Table-specific QR codes link directly to the live menu and automatically tag dine-in orders.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <ChefHat className="h-6 w-6 text-amber-600" />
              <h3 className="mt-3 font-semibold text-stone-900">Live Kitchen Display</h3>
              <p className="mt-1.5 text-sm text-stone-600">
                Real-time order tickets with customizations, special instructions, and one-tap status updates.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <ShieldCheck className="h-6 w-6 text-amber-600" />
              <h3 className="mt-3 font-semibold text-stone-900">Multi-Tenant &amp; Secure</h3>
              <p className="mt-1.5 text-sm text-stone-600">
                Row-level security isolation, server-validated pricing, GST invoicing, and role-based access.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-stone-200 bg-white py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold text-stone-900">Active Restaurants</h2>
                <p className="text-sm text-stone-600 mt-1">
                  Select a restaurant below to browse its menu and place an order.
                </p>
              </div>
            </div>

            {configError ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                Supabase environment variables are not configured yet. Configure{" "}
                <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                to load live restaurants.
              </div>
            ) : restaurants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-10 text-center">
                <Store className="h-10 w-10 text-stone-400 mx-auto" />
                <h3 className="mt-3 font-semibold text-stone-900">No restaurants published yet</h3>
                <p className="mt-1 text-sm text-stone-600">
                  Register an admin account to create your first restaurant, categories, and menu items.
                </p>
                <Link
                  href="/admin/register"
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
                >
                  Create First Restaurant
                </Link>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {restaurants.map((rest) => (
                  <Link
                    key={rest.id}
                    href={`/${rest.slug}`}
                    className="group rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                  >
                    <div className="h-40 bg-stone-100 relative overflow-hidden">
                      {rest.cover_image_url ? (
                        <img
                          src={rest.cover_image_url}
                          alt={rest.name}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-amber-50 to-stone-200">
                          <Store className="h-10 w-10 text-amber-600/60" />
                        </div>
                      )}
                      <span
                        className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          rest.is_open
                            ? "bg-emerald-600 text-white"
                            : "bg-stone-800 text-white"
                        }`}
                      >
                        {rest.is_open ? "Open" : "Closed"}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-bold text-lg text-stone-900 group-hover:text-amber-700">
                        {rest.name}
                      </h3>
                      {rest.description && (
                        <p className="mt-1 text-sm text-stone-600 line-clamp-2">
                          {rest.description}
                        </p>
                      )}
                      <div className="mt-auto pt-4 flex items-center justify-between text-xs text-stone-500">
                        <span>{rest.city || "View Menu"}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          Order Now <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
