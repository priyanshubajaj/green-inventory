import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// POST /api/items/:id/usage — log usage and update stock + rate
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { quantity_used, days } = body;

  if (typeof quantity_used !== "number" || quantity_used <= 0) {
    return NextResponse.json(
      { error: "quantity_used must be a positive number" },
      { status: 400 }
    );
  }
  if (typeof days !== "number" || days <= 0) {
    return NextResponse.json(
      { error: "days must be a positive number" },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM items WHERE id = ?")
    .get(id) as ItemRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const newQuantity = Math.max(existing.quantity - quantity_used, 0);
  const newUsageRate = Math.round((quantity_used / days) * 100) / 100;
  const isFinished = newQuantity === 0 ? 1 : existing.is_finished;

  db.prepare(
    "UPDATE items SET quantity = ?, usage_rate_per_day = ?, is_finished = ? WHERE id = ?"
  ).run(newQuantity, newUsageRate, isFinished, id);

  const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow;
  return NextResponse.json(enrichItem(row));
}
