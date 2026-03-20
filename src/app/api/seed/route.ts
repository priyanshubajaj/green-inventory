import { NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { v4 as uuid } from "uuid";
import fs from "fs";
import path from "path";

// POST /api/seed — populate database with sample data
export async function POST() {
  const db = getDb();

  // Clear existing data
  db.prepare("DELETE FROM supplier_items").run();
  db.prepare("DELETE FROM suppliers").run();
  db.prepare("DELETE FROM items").run();

  // Seed items
  const itemsPath = path.join(process.cwd(), "data", "seed_inventory.json");
  const itemsData = JSON.parse(fs.readFileSync(itemsPath, "utf-8"));
  const today = new Date().toISOString().split("T")[0];

  const insertItem = db.prepare(
    `INSERT INTO items (id, name, category, quantity, unit, expiry_date, added_date, usage_rate_per_day, cost_per_unit, recycle_suggestion, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const item of itemsData) {
    insertItem.run(
      uuid(),
      item.name,
      item.category,
      item.quantity,
      item.unit,
      item.expiry_date || null,
      today,
      item.usage_rate_per_day || 0,
      item.cost_per_unit || 0,
      item.recycle_suggestion || "",
      item.notes || ""
    );
  }

  // Seed suppliers
  const suppliersPath = path.join(process.cwd(), "data", "seed_suppliers.json");
  const suppliersData = JSON.parse(fs.readFileSync(suppliersPath, "utf-8"));
  const supplierIds: Record<string, string> = {};

  const insertSupplier = db.prepare(
    "INSERT INTO suppliers (id, name, delivery_days, is_sustainable, rating) VALUES (?, ?, ?, ?, ?)"
  );

  for (const s of suppliersData.suppliers) {
    const id = uuid();
    supplierIds[s.name] = id;
    insertSupplier.run(id, s.name, s.delivery_days, s.is_sustainable ? 1 : 0, s.rating ?? null);
  }

  // Seed supplier items
  const insertSupplierItem = db.prepare(
    "INSERT INTO supplier_items (id, supplier_id, item_name, category, price_per_unit, min_order_quantity) VALUES (?, ?, ?, ?, ?, ?)"
  );

  for (const si of suppliersData.supplier_items) {
    insertSupplierItem.run(
      uuid(),
      supplierIds[si.supplier],
      si.item_name,
      si.category,
      si.price_per_unit,
      si.min_order_quantity || 1
    );
  }

  return NextResponse.json({
    status: "seeded",
    items: itemsData.length,
    suppliers: suppliersData.suppliers.length,
    supplier_items: suppliersData.supplier_items.length,
  });
}
