import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { WasteSummary } from "@/lib/types";

// GET /api/dashboard/waste
export async function GET() {
  const db = getDb();
  const today = new Date().toISOString().split("T")[0];

  // Auto-mark expired, unfinished items as wasted
  db.prepare(
    "UPDATE items SET wasted = 1 WHERE expiry_date IS NOT NULL AND expiry_date < ? AND is_finished = 0"
  ).run(today);

  const total = db
    .prepare("SELECT COUNT(*) as count FROM items")
    .get() as { count: number };

  const wasted = db
    .prepare("SELECT COUNT(*) as count FROM items WHERE wasted = 1")
    .get() as { count: number };

  const wastedList = db
    .prepare("SELECT id, name, expiry_date FROM items WHERE wasted = 1")
    .all() as Array<{ id: string; name: string; expiry_date: string }>;

  const wasteRate =
    total.count > 0 ? Math.round((wasted.count / total.count) * 100) / 100 : 0;

  const summary: WasteSummary = {
    total_items: total.count,
    wasted_items: wasted.count,
    waste_rate: wasteRate,
    wasted_list: wastedList,
  };

  return NextResponse.json(summary);
}
