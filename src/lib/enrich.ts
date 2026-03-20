import { ItemRow, ItemResponse } from "./types";

export function enrichItem(row: ItemRow): ItemResponse {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let days_until_expiry: number | null = null;
  let expiry_status: "expired" | "warning" | "ok" = "ok";

  if (row.expiry_date) {
    const exp = new Date(row.expiry_date + "T00:00:00");
    days_until_expiry = Math.floor(
      (exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (days_until_expiry <= 0) {
      expiry_status = "expired";
    } else if (days_until_expiry < 3) {
      expiry_status = "warning";
    }
  }

  let days_of_stock_remaining: number | null = null;
  let stock_status: "out" | "low" | "ok" = "ok";

  if (row.quantity <= 0) {
    stock_status = "out";
    days_of_stock_remaining = 0;
  } else if (row.usage_rate_per_day > 0) {
    days_of_stock_remaining = Math.round(
      (row.quantity / row.usage_rate_per_day) * 10
    ) / 10;
    if (days_of_stock_remaining < 3) {
      stock_status = "low";
    }
  }

  return {
    id: row.id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    unit: row.unit,
    expiry_date: row.expiry_date,
    added_date: row.added_date,
    usage_rate_per_day: row.usage_rate_per_day,
    recycle_suggestion: row.recycle_suggestion,
    cost_per_unit: row.cost_per_unit,
    total_value: Math.round(row.cost_per_unit * row.quantity * 100) / 100,
    is_finished: Boolean(row.is_finished),
    wasted: Boolean(row.wasted),
    notes: row.notes,
    days_until_expiry,
    days_of_stock_remaining,
    expiry_status,
    stock_status,
  };
}
