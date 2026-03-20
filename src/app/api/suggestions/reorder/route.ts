import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";
import {
  generateReorderReasoning,
  batchReorderSummary,
} from "@/lib/ai-service";

interface SupplierCandidate {
  id: string;
  supplier_id: string;
  item_name: string;
  category: string;
  price_per_unit: number;
  min_order_quantity: number;
  supplier_name: string;
  delivery_days: number;
  is_sustainable: number;
  rating: number | null;
}

function computeUrgency(item: ReturnType<typeof enrichItem>): number | null {
  let daysOfStock = Infinity;
  let daysToExpiry = Infinity;

  if (item.days_of_stock_remaining !== null) {
    daysOfStock = item.days_of_stock_remaining;
  }
  if (item.days_until_expiry !== null) {
    daysToExpiry = item.days_until_expiry;
  }

  const urgency = Math.min(daysOfStock, daysToExpiry);
  if (urgency === Infinity) return null;
  return Math.max(urgency, 0);
}

function pickBestSupplier(
  candidates: SupplierCandidate[],
  urgencyDays: number
): SupplierCandidate {
  const scored = candidates.map((c) => {
    let score = 0;
    if (c.delivery_days <= urgencyDays) score += 100;
    if (c.is_sustainable) score += 20;
    score -= c.price_per_unit * 10;
    score += (c.rating || 3.0) * 5;
    return { score, candidate: c };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].candidate;
}

// GET /api/suggestions/reorder
export async function GET() {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM items WHERE is_finished = 0 AND quantity > 0")
    .all() as ItemRow[];

  const items = rows.map(enrichItem);
  const suggestions: Array<{
    item_id: string;
    item_name: string;
    urgency_days: number;
    recommended_supplier: string;
    supplier_name: string;
    price_per_unit: number;
    delivery_days: number;
    is_sustainable: boolean;
    reason: string;
  }> = [];

  // Collect items + best suppliers first (no async needed)
  const pending: Array<{
    item: ReturnType<typeof enrichItem>;
    best: SupplierCandidate;
    urgency: number;
  }> = [];

  for (const item of items) {
    const urgency = computeUrgency(item);
    if (urgency === null || urgency > 7) continue;

    const candidates = db
      .prepare(
        `SELECT si.*, s.name as supplier_name, s.delivery_days, s.is_sustainable, s.rating
         FROM supplier_items si
         JOIN suppliers s ON si.supplier_id = s.id
         WHERE LOWER(si.item_name) = LOWER(?) OR LOWER(si.category) = LOWER(?)`
      )
      .all(item.name, item.category) as SupplierCandidate[];

    if (candidates.length === 0) continue;

    pending.push({ item, best: pickBestSupplier(candidates, urgency), urgency });
  }

  // Fire all LLM reasoning calls in parallel
  const reasons = await Promise.all(
    pending.map((p) =>
      generateReorderReasoning(
        p.item.name,
        p.best.supplier_name,
        p.urgency,
        p.best.price_per_unit,
        Boolean(p.best.is_sustainable)
      )
    )
  );

  for (let i = 0; i < pending.length; i++) {
    const { item, best, urgency } = pending[i];
    suggestions.push({
      item_id: item.id,
      item_name: item.name,
      urgency_days: Math.round(urgency * 10) / 10,
      recommended_supplier: best.supplier_id,
      supplier_name: best.supplier_name,
      price_per_unit: best.price_per_unit,
      delivery_days: best.delivery_days,
      is_sustainable: Boolean(best.is_sustainable),
      reason: reasons[i],
    });
  }

  const batchSummary = await batchReorderSummary(suggestions);

  return NextResponse.json({
    suggestions,
    batch_summary: batchSummary,
    generated_at: new Date().toISOString(),
  });
}
