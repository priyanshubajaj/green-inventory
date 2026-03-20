import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { v4 as uuid } from "uuid";

// POST /api/items/import — import items from CSV
export async function POST(request: NextRequest) {
  try {
    const text = await request.text();
    const lines = text.split("\n").filter((l) => l.trim());

    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV must have a header row and at least one data row" }, { status: 400 });
    }

    // Parse header
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""));

    const requiredFields = ["name", "category", "quantity", "unit"];
    for (const field of requiredFields) {
      if (!headers.includes(field)) {
        return NextResponse.json({ error: `Missing required column: ${field}` }, { status: 400 });
      }
    }

    const validCategories = ["perishable", "office", "chemical", "equipment"];
    const validUnits = ["kg", "pcs", "liters", "units"];

    const db = getDb();
    const today = new Date().toISOString().split("T")[0];

    const insertItem = db.prepare(
      `INSERT INTO items (id, name, category, quantity, unit, expiry_date, added_date, usage_rate_per_day, cost_per_unit, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let imported = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = (values[idx] || "").trim().replace(/^"|"$/g, "");
      });

      // Validate
      if (!row.name) {
        errors.push(`Row ${i + 1}: missing name`);
        continue;
      }
      if (!validCategories.includes(row.category)) {
        errors.push(`Row ${i + 1}: invalid category "${row.category}"`);
        continue;
      }
      const quantity = parseFloat(row.quantity);
      if (isNaN(quantity) || quantity < 0) {
        errors.push(`Row ${i + 1}: invalid quantity`);
        continue;
      }
      if (!validUnits.includes(row.unit)) {
        errors.push(`Row ${i + 1}: invalid unit "${row.unit}"`);
        continue;
      }

      const costPerUnit = parseFloat(row.cost_per_unit || "0") || 0;
      const usageRate = parseFloat(row.usage_rate_per_day || "0") || 0;

      insertItem.run(
        uuid(),
        row.name,
        row.category,
        quantity,
        row.unit,
        row.expiry_date || null,
        today,
        usageRate,
        costPerUnit,
        row.notes || ""
      );
      imported++;
    }

    return NextResponse.json({
      imported,
      errors: errors.length > 0 ? errors : undefined,
      total_rows: lines.length - 1,
    });
  } catch {
    return NextResponse.json({ error: "Failed to parse CSV" }, { status: 400 });
  }
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}
