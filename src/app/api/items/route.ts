import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { categorizeAndSuggest } from "@/lib/ai-service";
import { ItemRow } from "@/lib/types";
import { v4 as uuid } from "uuid";

// GET /api/items — list with search/filter/sort
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const expiryStatus = searchParams.get("expiry_status") || "";
  const stockStatus = searchParams.get("stock_status") || "";
  const sortBy = searchParams.get("sort_by") || "name";
  const sortOrder = searchParams.get("sort_order") || "asc";

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM items WHERE is_finished = 0")
    .all() as ItemRow[];

  let items = rows.map(enrichItem);

  // Filter
  if (search) {
    const q = search.toLowerCase();
    items = items.filter((i) => i.name.toLowerCase().includes(q));
  }
  if (category) {
    items = items.filter((i) => i.category === category);
  }
  if (expiryStatus) {
    items = items.filter((i) => i.expiry_status === expiryStatus);
  }
  if (stockStatus) {
    items = items.filter((i) => i.stock_status === stockStatus);
  }

  // Sort
  const validSorts = ["name", "expiry_date", "quantity", "category"];
  const field = validSorts.includes(sortBy) ? sortBy : "name";
  items.sort((a, b) => {
    const aVal = a[field as keyof typeof a] ?? "";
    const bVal = b[field as keyof typeof b] ?? "";
    if (typeof aVal === "number" && typeof bVal === "number") {
      return sortOrder === "desc" ? bVal - aVal : aVal - bVal;
    }
    return sortOrder === "desc"
      ? String(bVal).localeCompare(String(aVal))
      : String(aVal).localeCompare(String(bVal));
  });

  return NextResponse.json(items);
}

// POST /api/items — create item
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, category, quantity, unit, expiry_date, usage_rate_per_day, cost_per_unit, notes } = body;

    // Validation
    if (!name || typeof name !== "string" || name.trim() === "") {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    const validCategories = ["perishable", "office", "chemical", "equipment"];
    if (!validCategories.includes(category)) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    if (typeof quantity !== "number" || quantity < 0) {
      return NextResponse.json({ error: "Quantity must be >= 0" }, { status: 400 });
    }
    const validUnits = ["kg", "pcs", "liters", "units"];
    if (!validUnits.includes(unit)) {
      return NextResponse.json({ error: "Invalid unit" }, { status: 400 });
    }

    // AI categorization + recycling suggestion
    const aiResult = await categorizeAndSuggest(name, category);

    const id = uuid();
    const today = new Date().toISOString().split("T")[0];

    const db = getDb();
    db.prepare(
      `INSERT INTO items (id, name, category, quantity, unit, expiry_date, added_date, usage_rate_per_day, cost_per_unit, recycle_suggestion, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      name.trim(),
      aiResult.category,
      quantity,
      unit,
      expiry_date || null,
      today,
      usage_rate_per_day || 0,
      cost_per_unit || 0,
      aiResult.recycle_suggestion,
      notes || ""
    );

    const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow;
    return NextResponse.json(enrichItem(row), { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
