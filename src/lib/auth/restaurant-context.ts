import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  MemberRole,
  Restaurant,
  RestaurantMember,
  RestaurantSettings,
} from "@/types/database";

export interface AdminContext {
  userId: string;
  userEmail: string | undefined;
  member: RestaurantMember;
  restaurant: Restaurant;
  settings: RestaurantSettings;
}

const loadBaseAdminContext = cache(async (): Promise<AdminContext> => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const user = session?.user;
  if (!user) {
    redirect("/admin/login");
  }

  const { data: memberships, error } = await supabase
    .from("restaurant_members")
    .select("*, restaurants(*, restaurant_settings(*))")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1);

  if (error || !memberships || memberships.length === 0) {
    redirect("/admin/onboarding");
  }

  const membership = memberships[0] as RestaurantMember & {
    restaurants: Restaurant & {
      restaurant_settings: RestaurantSettings | RestaurantSettings[];
    };
  };

  const rawSettings = membership.restaurants.restaurant_settings;
  const settings = Array.isArray(rawSettings) ? rawSettings[0] : rawSettings;

  return {
    userId: user.id,
    userEmail: user.email,
    member: membership,
    restaurant: membership.restaurants,
    settings: settings as RestaurantSettings,
  };
});

export async function getAdminContext(
  allowedRoles?: MemberRole[]
): Promise<AdminContext> {
  const ctx = await loadBaseAdminContext();

  if (allowedRoles && !allowedRoles.includes(ctx.member.role)) {
    redirect("/admin/dashboard?error=forbidden");
  }

  return ctx;
}

export async function requireApiAuth(allowedRoles?: MemberRole[]): Promise<
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      userId: string;
      member: RestaurantMember;
      restaurantId: string;
    }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: memberships } = await supabase
    .from("restaurant_members")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1);

  if (!memberships || memberships.length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "No active restaurant membership found" },
        { status: 403 }
      ),
    };
  }

  const member = memberships[0] as RestaurantMember;
  if (allowedRoles && !allowedRoles.includes(member.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Insufficient permissions for this action" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    supabase,
    userId: user.id,
    member,
    restaurantId: member.restaurant_id,
  };
}
