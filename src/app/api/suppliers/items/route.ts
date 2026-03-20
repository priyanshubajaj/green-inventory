import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { SupplierItemRow } from "@/lib/types";
import { v4 as uuid } from "uuid";

// GET /api/suppliers/items
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const itemName = searchParams.get("item_name") || "";
  const category = searchParams.get("category") || "";

  const db = getDb();
  let query = `
    SELECT si.*, s.name as supplier_name, s.delivery_days, s.is_sustainable, s.rating
    FROM supplier_items si
    JOIN suppliers s ON si.supplier_id = s.id
  `;
  const conditions: string[] = [];
  const params: string[] = [];

  if (itemName) {
    conditions.push("LOWER(si.item_name) = LOWER(?)");
    params.push(itemName);
  }
  if (category) {
    conditions.push("LOWER(si.category) = LOWER(?)");
    params.push(category);
  }

  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" OR ");
  }

  query += " ORDER BY si.price_per_unit ASC";

  const rows = db.prepare(query).all(...params);
  return NextResponse.json(rows);
}

// POST /api/suppliers/items
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { supplier_id, item_name, category, price_per_unit, min_order_quantity } = body;

  if (!supplier_id || !item_name || !category) {
    return NextResponse.json(
      { error: "supplier_id, item_name, and category are required" },
      { status: 400 }
    );
  }
  if (typeof price_per_unit !== "number" || price_per_unit <= 0) {
    return NextResponse.json({ error: "price_per_unit must be > 0" }, { status: 400 });
  }

  const id = uuid();
  const db = getDb();
  db.prepare(
    "INSERT INTO supplier_items (id, supplier_id, item_name, category, price_per_unit, min_order_quantity) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, supplier_id, item_name.trim(), category, price_per_unit, min_order_quantity || 1);

  const row = db.prepare("SELECT * FROM supplier_items WHERE id = ?").get(id) as SupplierItemRow;
  return NextResponse.json(row, { status: 201 });
}
