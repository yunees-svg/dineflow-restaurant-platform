import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublicRestaurantBySlug } from "@/lib/data/restaurant-public";
import { ProductCustomizer } from "@/components/customer/product-customizer";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ restaurantSlug: string; productId: string }>;
}) {
  const { restaurantSlug, productId } = await params;
  const data = await getPublicRestaurantBySlug(restaurantSlug);

  if (!data) {
    notFound();
  }

  const product = data.products.find((p) => p.id === productId);
  if (!product) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-8">
      <Link
        href={`/${restaurantSlug}/menu`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900 mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Menu
      </Link>

      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <ProductCustomizer
          product={product}
          currencySymbol={data.settings?.currency_symbol || "₹"}
        />
      </div>
    </div>
  );
}
