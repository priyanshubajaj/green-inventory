import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { SupplierRow } from "@/lib/types";
import { v4 as uuid } from "uuid";

// GET /api/suppliers
export async function GET() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM suppliers ORDER BY name").all() as SupplierRow[];

  const suppliers = rows.map((r) => ({
    ...r,
    is_sustainable: Boolean(r.is_sustainable),
  }));

  return NextResponse.json(suppliers);
}

// POST /api/suppliers
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, delivery_days, is_sustainable, rating } = body;

  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (typeof delivery_days !== "number" || delivery_days < 0) {
    return NextResponse.json({ error: "delivery_days must be >= 0" }, { status: 400 });
  }

  const id = uuid();
  const db = getDb();
  db.prepare(
    "INSERT INTO suppliers (id, name, delivery_days, is_sustainable, rating) VALUES (?, ?, ?, ?, ?)"
  ).run(id, name.trim(), delivery_days, is_sustainable ? 1 : 0, rating ?? null);

  const row = db.prepare("SELECT * FROM suppliers WHERE id = ?").get(id) as SupplierRow;
  return NextResponse.json(
    { ...row, is_sustainable: Boolean(row.is_sustainable) },
    { status: 201 }
  );
}
