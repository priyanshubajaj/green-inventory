import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { ItemRow } from "@/lib/types";

// POST /api/items/:id/action?action=use|donate|compost
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  const validActions = ["use", "donate", "compost"];
  if (!action || !validActions.includes(action)) {
    return NextResponse.json(
      { error: "Action must be one of: use, donate, compost" },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as ItemRow | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  db.prepare(
    "UPDATE items SET is_finished = 1, quantity = 0, notes = ? WHERE id = ?"
  ).run(`Action taken: ${action}`, id);

  return NextResponse.json({ status: "ok", action });
}
