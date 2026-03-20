import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";

// GET /api/dashboard/expiry
export async function GET() {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM items WHERE is_finished = 0")
    .all() as ItemRow[];

  const items = rows.map(enrichItem);

  const expired = items.filter((i) => i.expiry_status === "expired");
  const warning = items.filter((i) => i.expiry_status === "warning");
  const ok = items.filter((i) => i.expiry_status === "ok");

  // Sort each group by urgency
  expired.sort((a, b) => (a.days_until_expiry ?? 0) - (b.days_until_expiry ?? 0));
  warning.sort((a, b) => (a.days_until_expiry ?? 0) - (b.days_until_expiry ?? 0));

  return NextResponse.json({
    expired,
    warning,
    ok,
    summary: {
      total: items.length,
      expired_count: expired.length,
      warning_count: warning.length,
      ok_count: ok.length,
    },
  });
}
