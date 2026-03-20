import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// GET /api/dashboard/depletion
export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM items WHERE is_finished = 0 AND usage_rate_per_day > 0"
    )
    .all() as ItemRow[];

  const items = rows
    .map(enrichItem)
    .filter((i) => i.days_of_stock_remaining !== null)
    .sort((a, b) => (a.days_of_stock_remaining ?? 999) - (b.days_of_stock_remaining ?? 999));

  const critical = items.filter((i) => (i.days_of_stock_remaining ?? 999) < 3);
  const low = items.filter(
    (i) =>
      (i.days_of_stock_remaining ?? 999) >= 3 &&
      (i.days_of_stock_remaining ?? 999) < 7
  );
  const ok = items.filter((i) => (i.days_of_stock_remaining ?? 999) >= 7);

  return NextResponse.json({
    critical,
    low,
    ok,
    summary: {
      total_tracked: items.length,
      critical_count: critical.length,
      low_count: low.length,
    },
  });
}
