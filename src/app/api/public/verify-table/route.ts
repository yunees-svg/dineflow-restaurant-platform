import { NextRequest, NextResponse } from "next/server";
import { verifyPublicTable } from "@/lib/data/restaurant-public";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const restaurantId = searchParams.get("restaurantId");
  const tableParam = searchParams.get("table");

  if (!restaurantId || !tableParam) {
    return NextResponse.json(
      { error: "Missing restaurantId or table parameter" },
      { status: 400 }
    );
  }

  const table = await verifyPublicTable(restaurantId, tableParam);
  if (!table) {
    return NextResponse.json(
      { error: "Table not found or inactive" },
      { status: 404 }
    );
  }

  return NextResponse.json({ table });
}
