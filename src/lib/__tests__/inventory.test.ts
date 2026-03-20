import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { enrichItem } from "../enrich";
import { ItemRow } from "../types";

// --- Unit tests for enrich logic ---

function makeItem(overrides: Partial<ItemRow> = {}): ItemRow {
  return {
    id: "test-id",
    name: "Test Item",
    category: "perishable",
    quantity: 10,
    unit: "kg",
    expiry_date: null,
    added_date: "2026-03-19",
    usage_rate_per_day: 0,
    recycle_suggestion: "",
    cost_per_unit: 0,
    is_finished: 0,
    wasted: 0,
    notes: "",
    ...overrides,
  };
}

describe("enrichItem", () => {
  // Test 1: Happy path — normal item with expiry and usage rate
  it("should compute expiry and stock status correctly for a normal item", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    const expiry = futureDate.toISOString().split("T")[0];

    const item = makeItem({
      quantity: 10,
      usage_rate_per_day: 2,
      expiry_date: expiry,
    });

    const result = enrichItem(item);

    expect(result.days_until_expiry).toBeGreaterThanOrEqual(9);
    expect(result.days_until_expiry).toBeLessThanOrEqual(10);
    expect(result.expiry_status).toBe("ok");
    expect(result.days_of_stock_remaining).toBe(5);
    expect(result.stock_status).toBe("ok");
    expect(result.is_finished).toBe(false);
    expect(result.wasted).toBe(false);
  });

  // Test 2: Edge case — expired item
  it("should mark expired items correctly", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    const expiry = pastDate.toISOString().split("T")[0];

    const item = makeItem({
      expiry_date: expiry,
      quantity: 5,
      usage_rate_per_day: 1,
    });

    const result = enrichItem(item);

    expect(result.days_until_expiry).toBeLessThanOrEqual(-4);
    expect(result.expiry_status).toBe("expired");
  });

  // Test 3: Edge case — warning status (expiring within 3 days)
  it("should mark items expiring within 3 days as warning", () => {
    const soonDate = new Date();
    soonDate.setDate(soonDate.getDate() + 2);
    const expiry = soonDate.toISOString().split("T")[0];

    const item = makeItem({ expiry_date: expiry });
    const result = enrichItem(item);

    expect(result.days_until_expiry).toBeGreaterThanOrEqual(1);
    expect(result.days_until_expiry).toBeLessThanOrEqual(2);
    expect(result.expiry_status).toBe("warning");
  });

  // Test 4: Edge case — zero usage rate (no division by zero)
  it("should handle zero usage rate without errors", () => {
    const item = makeItem({
      quantity: 100,
      usage_rate_per_day: 0,
    });

    const result = enrichItem(item);

    expect(result.days_of_stock_remaining).toBeNull();
    expect(result.stock_status).toBe("ok");
  });

  // Test 5: Edge case — zero quantity
  it("should mark zero quantity items as out of stock", () => {
    const item = makeItem({
      quantity: 0,
      usage_rate_per_day: 1,
    });

    const result = enrichItem(item);

    expect(result.stock_status).toBe("out");
    expect(result.days_of_stock_remaining).toBe(0);
  });

  // Test 6: Edge case — low stock
  it("should mark items with less than 3 days of stock as low", () => {
    const item = makeItem({
      quantity: 2,
      usage_rate_per_day: 1,
    });

    const result = enrichItem(item);

    expect(result.days_of_stock_remaining).toBe(2);
    expect(result.stock_status).toBe("low");
  });

  // Test 7: No expiry date
  it("should handle items without expiry date", () => {
    const item = makeItem({ expiry_date: null });
    const result = enrichItem(item);

    expect(result.days_until_expiry).toBeNull();
    expect(result.expiry_status).toBe("ok");
  });
});

// --- Integration tests for database operations ---

describe("Database operations", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(":memory:");
    db.exec(`
      CREATE TABLE items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        quantity REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL,
        expiry_date TEXT,
        added_date TEXT NOT NULL,
        usage_rate_per_day REAL NOT NULL DEFAULT 0,
        recycle_suggestion TEXT DEFAULT '',
        cost_per_unit REAL NOT NULL DEFAULT 0,
        is_finished INTEGER NOT NULL DEFAULT 0,
        wasted INTEGER NOT NULL DEFAULT 0,
        notes TEXT DEFAULT ''
      );
      CREATE TABLE suppliers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        delivery_days INTEGER NOT NULL,
        is_sustainable INTEGER NOT NULL DEFAULT 0,
        rating REAL
      );
      CREATE TABLE supplier_items (
        id TEXT PRIMARY KEY,
        supplier_id TEXT NOT NULL,
        item_name TEXT NOT NULL,
        category TEXT NOT NULL,
        price_per_unit REAL NOT NULL,
        min_order_quantity REAL NOT NULL DEFAULT 1,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
      );
    `);
  });

  afterEach(() => {
    db.close();
  });

  // Test 8: Happy path — full CRUD
  it("should create, read, update, and delete items", () => {
    // Create
    db.prepare(
      "INSERT INTO items (id, name, category, quantity, unit, added_date) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("item-1", "Bananas", "perishable", 10, "kg", "2026-03-19");

    // Read
    const item = db.prepare("SELECT * FROM items WHERE id = ?").get("item-1") as ItemRow;
    expect(item.name).toBe("Bananas");
    expect(item.quantity).toBe(10);

    // Update
    db.prepare("UPDATE items SET quantity = ? WHERE id = ?").run(5, "item-1");
    const updated = db.prepare("SELECT * FROM items WHERE id = ?").get("item-1") as ItemRow;
    expect(updated.quantity).toBe(5);

    // Delete
    db.prepare("DELETE FROM items WHERE id = ?").run("item-1");
    const deleted = db.prepare("SELECT * FROM items WHERE id = ?").get("item-1");
    expect(deleted).toBeUndefined();
  });

  // Test 9: Waste auto-marking
  it("should mark expired unfinished items as wasted", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 2);
    const expiry = pastDate.toISOString().split("T")[0];
    const today = new Date().toISOString().split("T")[0];

    db.prepare(
      "INSERT INTO items (id, name, category, quantity, unit, expiry_date, added_date) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run("item-1", "Old Milk", "perishable", 1, "liters", expiry, "2026-03-01");

    // Run the waste detection query
    db.prepare(
      "UPDATE items SET wasted = 1 WHERE expiry_date IS NOT NULL AND expiry_date < ? AND is_finished = 0"
    ).run(today);

    const item = db.prepare("SELECT * FROM items WHERE id = ?").get("item-1") as ItemRow;
    expect(item.wasted).toBe(1);
  });

  // Test 10: Supplier scoring
  it("should find suppliers and allow scoring", () => {
    db.prepare(
      "INSERT INTO suppliers (id, name, delivery_days, is_sustainable, rating) VALUES (?, ?, ?, ?, ?)"
    ).run("s1", "GreenFarm", 1, 1, 4.8);
    db.prepare(
      "INSERT INTO suppliers (id, name, delivery_days, is_sustainable, rating) VALUES (?, ?, ?, ?, ?)"
    ).run("s2", "CheapCo", 3, 0, 3.5);

    db.prepare(
      "INSERT INTO supplier_items (id, supplier_id, item_name, category, price_per_unit, min_order_quantity) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("si1", "s1", "Apples", "perishable", 3.5, 5);
    db.prepare(
      "INSERT INTO supplier_items (id, supplier_id, item_name, category, price_per_unit, min_order_quantity) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("si2", "s2", "Apples", "perishable", 2.5, 20);

    const candidates = db.prepare(`
      SELECT si.*, s.name as supplier_name, s.delivery_days, s.is_sustainable, s.rating
      FROM supplier_items si
      JOIN suppliers s ON si.supplier_id = s.id
      WHERE LOWER(si.item_name) = LOWER(?)
    `).all("Apples") as Array<{ supplier_name: string; delivery_days: number; is_sustainable: number; price_per_unit: number; rating: number }>;

    expect(candidates).toHaveLength(2);

    // Score them with urgency = 2 days
    const urgency = 2;
    const scored = candidates.map((c) => {
      let score = 0;
      if (c.delivery_days <= urgency) score += 100;
      if (c.is_sustainable) score += 20;
      score -= c.price_per_unit * 10;
      score += (c.rating || 3.0) * 5;
      return { name: c.supplier_name, score };
    });
    scored.sort((a, b) => b.score - a.score);

    // GreenFarm should win: delivers in 1 day (< 2 urgency), is sustainable
    expect(scored[0].name).toBe("GreenFarm");
  });
});
