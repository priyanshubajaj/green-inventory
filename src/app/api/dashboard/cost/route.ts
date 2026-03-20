import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// GET /api/dashboard/cost
export async function GET() {
  const db = getDb();

  // Active items
  const activeItems = (
    db.prepare("SELECT * FROM items WHERE is_finished = 0").all() as ItemRow[]
  ).map(enrichItem);

  // Total inventory value
  const totalValue = activeItems.reduce((sum, i) => sum + i.total_value, 0);

  // Value by category
  const categoryMap: Record<string, { value: number; item_count: number }> = {};
  for (const item of activeItems) {
    if (!categoryMap[item.category]) {
      categoryMap[item.category] = { value: 0, item_count: 0 };
    }
    categoryMap[item.category].value += item.total_value;
    categoryMap[item.category].item_count += 1;
  }
  const byCategory = Object.entries(categoryMap)
    .map(([category, data]) => ({
      category,
      value: Math.round(data.value * 100) / 100,
      item_count: data.item_count,
    }))
    .sort((a, b) => b.value - a.value);

  // Top 5 items by value
  const topItems = [...activeItems]
    .sort((a, b) => b.total_value - a.total_value)
    .slice(0, 5)
    .map((i) => ({ name: i.name, value: i.total_value }));

  // Wasted value
  const wastedItems = (
    db.prepare("SELECT * FROM items WHERE wasted = 1").all() as ItemRow[]
  ).map(enrichItem);
  const wastedValue = wastedItems.reduce((sum, i) => sum + (i.cost_per_unit * i.quantity), 0);

  // Reorder cost estimate — from suggestions logic
  const urgentItems = activeItems.filter((i) => {
    let urgency = Infinity;
    if (i.days_of_stock_remaining !== null) urgency = Math.min(urgency, i.days_of_stock_remaining);
    if (i.days_until_expiry !== null) urgency = Math.min(urgency, i.days_until_expiry);
    return urgency <= 7 && urgency !== Infinity;
  });

  let reorderEstimate = 0;
  for (const item of urgentItems) {
    // Estimate reorder cost using the item's own cost_per_unit * a week's worth of usage
    const weekUsage = item.usage_rate_per_day * 7;
    reorderEstimate += weekUsage * item.cost_per_unit;
  }

  // Daily burn rate
  const dailyBurnRate = activeItems.reduce(
    (sum, i) => sum + i.usage_rate_per_day * i.cost_per_unit,
    0
  );

  return NextResponse.json({
    total_inventory_value: Math.round(totalValue * 100) / 100,
    by_category: byCategory,
    top_items: topItems,
    wasted_value: Math.round(wastedValue * 100) / 100,
    reorder_cost_estimate: Math.round(reorderEstimate * 100) / 100,
    daily_burn_rate: Math.round(dailyBurnRate * 100) / 100,
    weekly_burn_rate: Math.round(dailyBurnRate * 7 * 100) / 100,
  });
}
