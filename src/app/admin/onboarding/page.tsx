"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Store, Loader2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminOnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc("bootstrap_restaurant", {
        p_name: name,
        p_slug: slug,
        p_phone: phone || null,
        p_email: null,
        p_address_line1: address || null,
        p_city: city || null,
      });
      if (rpcError) throw rpcError;

      router.push("/admin/dashboard");
      router.refresh();
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "Failed to create restaurant";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white">
            <Store className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-stone-900">
              Set Up Your Restaurant
            </h1>
            <p className="text-xs text-stone-500">
              Create your storefront and admin workspace
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rest-name">Restaurant Name *</Label>
            <Input
              id="rest-name"
              required
              placeholder="e.g., Tokyo Bowl Kitchen"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rest-slug">Storefront URL Slug *</Label>
            <div className="flex items-center rounded-lg border border-stone-300 bg-stone-50 overflow-hidden">
              <span className="px-3 text-xs text-stone-500 border-r border-stone-300">
                /
              </span>
              <input
                id="rest-slug"
                required
                pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                placeholder="tokyo-bowl-kitchen"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                className="flex-1 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rest-phone">Phone</Label>
              <Input
                id="rest-phone"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rest-city">City</Label>
              <Input
                id="rest-city"
                placeholder="Bengaluru"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rest-address">Street Address</Label>
            <Input
              id="rest-address"
              placeholder="12th Main, Indiranagar"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Restaurant...
              </>
            ) : (
              "Launch Dashboard"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
