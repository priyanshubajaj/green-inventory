import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// GET /api/items/export — export inventory as CSV
export async function GET() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM items").all() as ItemRow[];
  const items = rows.map(enrichItem);

  const headers = [
    "name",
    "category",
    "quantity",
    "unit",
    "cost_per_unit",
    "total_value",
    "expiry_date",
    "usage_rate_per_day",
    "expiry_status",
    "stock_status",
    "days_until_expiry",
    "days_of_stock_remaining",
    "is_finished",
    "wasted",
    "recycle_suggestion",
    "notes",
  ];

  const csvRows = [headers.join(",")];

  for (const item of items) {
    const row = [
      `"${item.name.replace(/"/g, '""')}"`,
      item.category,
      item.quantity,
      item.unit,
      item.cost_per_unit,
      item.total_value,
      item.expiry_date || "",
      item.usage_rate_per_day,
      item.expiry_status,
      item.stock_status,
      item.days_until_expiry ?? "",
      item.days_of_stock_remaining ?? "",
      item.is_finished,
      item.wasted,
      `"${(item.recycle_suggestion || "").replace(/"/g, '""')}"`,
      `"${(item.notes || "").replace(/"/g, '""')}"`,
    ];
    csvRows.push(row.join(","));
  }

  const csv = csvRows.join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="inventory-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
}
