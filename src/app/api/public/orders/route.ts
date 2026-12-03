import { NextRequest, NextResponse } from "next/server";
import { createOrderSchema } from "@/lib/validators/schemas";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid order payload",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc("create_restaurant_order", {
      p_payload: parsed.data,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Failed to place order" },
        { status: 400 }
      );
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
