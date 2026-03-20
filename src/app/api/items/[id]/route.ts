import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// GET /api/items/:id
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow | undefined;

  if (!row) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  return NextResponse.json(enrichItem(row));
}

// PUT /api/items/:id
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const existing = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const body = await request.json();
  const updates: string[] = [];
  const values: unknown[] = [];

  const allowedFields = [
    "name", "category", "quantity", "unit", "expiry_date",
    "usage_rate_per_day", "cost_per_unit", "notes", "recycle_suggestion",
  ];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(body[field]);
    }
  }

  // Boolean fields
  if (body.is_finished !== undefined) {
    updates.push("is_finished = ?");
    values.push(body.is_finished ? 1 : 0);
  }
  if (body.wasted !== undefined) {
    updates.push("wasted = ?");
    values.push(body.wasted ? 1 : 0);
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  values.push(id);
  db.prepare(`UPDATE items SET ${updates.join(", ")} WHERE id = ?`).run(...values);

  const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow;
  return NextResponse.json(enrichItem(row));
}

// DELETE /api/items/:id
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const existing = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM items WHERE id = ?").run(id);
  return NextResponse.json({ status: "deleted" });
}
