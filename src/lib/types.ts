// --- Database row types ---
export interface ItemRow {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_date: string | null;
  added_date: string;
  usage_rate_per_day: number;
  recycle_suggestion: string;
  cost_per_unit: number;
  is_finished: number; // SQLite boolean 0/1
  wasted: number;
  notes: string;
}

export interface SupplierRow {
  id: string;
  name: string;
  delivery_days: number;
  is_sustainable: number;
  rating: number | null;
}

export interface SupplierItemRow {
  id: string;
  supplier_id: string;
  item_name: string;
  category: string;
  price_per_unit: number;
  min_order_quantity: number;
}

// --- API response types ---
export interface ItemResponse {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_date: string | null;
  added_date: string;
  usage_rate_per_day: number;
  recycle_suggestion: string;
  cost_per_unit: number;
  total_value: number;
  is_finished: boolean;
  wasted: boolean;
  notes: string;
  // Computed
  days_until_expiry: number | null;
  days_of_stock_remaining: number | null;
  expiry_status: "expired" | "warning" | "ok";
  stock_status: "out" | "low" | "ok";
}

export interface SupplierResponse {
  id: string;
  name: string;
  delivery_days: number;
  is_sustainable: boolean;
  rating: number | null;
}

export interface ReorderSuggestion {
  item_id: string;
  item_name: string;
  urgency_days: number;
  recommended_supplier: string;
  supplier_name: string;
  price_per_unit: number;
  delivery_days: number;
  is_sustainable: boolean;
  reason: string;
}

export interface ReorderResponse {
  suggestions: ReorderSuggestion[];
  batch_summary: string;
  generated_at: string;
}

export interface WasteSummary {
  total_items: number;
  wasted_items: number;
  waste_rate: number;
  wasted_list: { id: string; name: string; expiry_date: string }[];
}

// --- Request types ---
export interface ItemCreateRequest {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  expiry_date?: string | null;
  usage_rate_per_day?: number;
  cost_per_unit?: number;
  notes?: string;
}

export interface ItemUpdateRequest {
  name?: string;
  category?: string;
  quantity?: number;
  unit?: string;
  expiry_date?: string | null;
  usage_rate_per_day?: number;
  cost_per_unit?: number;
  is_finished?: boolean;
  wasted?: boolean;
  notes?: string;
}

// --- Cost types ---
export interface CostSummary {
  total_inventory_value: number;
  by_category: { category: string; value: number; item_count: number }[];
  top_items: { name: string; value: number }[];
  reorder_cost_estimate: number;
}

// --- Chat types ---
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
