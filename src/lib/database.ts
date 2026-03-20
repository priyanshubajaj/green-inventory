import Database from "better-sqlite3";
import path from "path";

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "inventory.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initDb(db);
  }
  return db;
}

function initDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('perishable','office','chemical','equipment')),
      quantity REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL CHECK(unit IN ('kg','pcs','liters','units')),
      expiry_date TEXT,
      added_date TEXT NOT NULL,
      usage_rate_per_day REAL NOT NULL DEFAULT 0,
      recycle_suggestion TEXT DEFAULT '',
      cost_per_unit REAL NOT NULL DEFAULT 0,
      is_finished INTEGER NOT NULL DEFAULT 0,
      wasted INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      delivery_days INTEGER NOT NULL,
      is_sustainable INTEGER NOT NULL DEFAULT 0,
      rating REAL
    );

    CREATE TABLE IF NOT EXISTS supplier_items (
      id TEXT PRIMARY KEY,
      supplier_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      price_per_unit REAL NOT NULL,
      min_order_quantity REAL NOT NULL DEFAULT 1,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
    );
  `);
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
