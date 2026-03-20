"use client";

import { useState, useEffect } from "react";
import { ItemResponse } from "@/lib/types";
import ItemForm from "./ItemForm";

interface Props {
  refreshKey: number;
  onRefresh: () => void;
}

export default function InventoryTab({ refreshKey, onRefresh }: Props) {
  const [items, setItems] = useState<ItemResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [expiryStatus, setExpiryStatus] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<ItemResponse | null>(null);
  const [usageItem, setUsageItem] = useState<ItemResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (category) params.set("category", category);
      if (expiryStatus) params.set("expiry_status", expiryStatus);
      if (stockStatus) params.set("stock_status", stockStatus);
      params.set("sort_by", sortBy);
      params.set("sort_order", sortOrder);

      const res = await fetch(`/api/items?${params}`);
      const data = await res.json();
      if (!cancelled) {
        setItems(data);
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [search, category, expiryStatus, stockStatus, sortBy, sortOrder, refreshKey]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this item?")) return;
    await fetch(`/api/items/${id}`, { method: "DELETE" });
    onRefresh();
  };

  const handleAction = async (id: string, action: string) => {
    await fetch(`/api/items/${id}/action?action=${action}`, { method: "POST" });
    onRefresh();
  };

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
      expired: "bg-red-100 text-red-800",
      warning: "bg-yellow-100 text-yellow-800",
      ok: "bg-green-100 text-green-800",
      out: "bg-red-100 text-red-800",
      low: "bg-orange-100 text-orange-800",
    };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[status] || colors.ok}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  return (
    <div>
      {/* Search & Filters */}
      <div className="bg-white rounded-lg shadow p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className="border rounded px-3 py-2 text-sm text-gray-900">
              <option value="">All</option>
              <option value="perishable">Perishable</option>
              <option value="office">Office</option>
              <option value="chemical">Chemical</option>
              <option value="equipment">Equipment</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Expiry</label>
            <select value={expiryStatus} onChange={(e) => setExpiryStatus(e.target.value)}
              className="border rounded px-3 py-2 text-sm text-gray-900">
              <option value="">All</option>
              <option value="expired">Expired</option>
              <option value="warning">Warning</option>
              <option value="ok">OK</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Stock</label>
            <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)}
              className="border rounded px-3 py-2 text-sm text-gray-900">
              <option value="">All</option>
              <option value="out">Out</option>
              <option value="low">Low</option>
              <option value="ok">OK</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Sort</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
              className="border rounded px-3 py-2 text-sm text-gray-900">
              <option value="name">Name</option>
              <option value="expiry_date">Expiry Date</option>
              <option value="quantity">Quantity</option>
              <option value="category">Category</option>
            </select>
          </div>
          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className="border rounded px-3 py-2 text-sm hover:bg-gray-50"
          >
            {sortOrder === "asc" ? "A-Z" : "Z-A"}
          </button>
          <button
            onClick={() => { setEditItem(null); setShowForm(true); }}
            className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
          >
            + Add Item
          </button>
          <a
            href="/api/items/export"
            download
            className="border rounded px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
          >
            Export CSV
          </a>
          <label className="border rounded px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 cursor-pointer">
            Import CSV
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const res = await fetch("/api/items/import", {
                  method: "POST",
                  body: text,
                });
                const result = await res.json();
                if (result.errors?.length) {
                  alert(`Imported ${result.imported} items. Errors:\n${result.errors.join("\n")}`);
                } else {
                  alert(`Successfully imported ${result.imported} items`);
                }
                onRefresh();
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {/* Add/Edit Form Modal */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
          onClick={() => { setShowForm(false); setEditItem(null); }}
        >
          <div
            className="bg-white rounded-lg shadow-xl p-6 w-full max-w-lg mx-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => { setShowForm(false); setEditItem(null); }}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-800 text-xl leading-none"
              aria-label="Close"
            >
              &times;
            </button>
            <ItemForm
              item={editItem}
              onSave={() => { setShowForm(false); setEditItem(null); onRefresh(); }}
              onCancel={() => { setShowForm(false); setEditItem(null); }}
            />
          </div>
        </div>
      )}

      {/* Log Usage Modal */}
      {usageItem && (
        <UsageModal
          item={usageItem}
          onClose={() => setUsageItem(null)}
          onSaved={() => { setUsageItem(null); onRefresh(); }}
        />
      )}

      {/* Items Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No items found. Add your first item or{" "}
            <button
              onClick={async () => {
                await fetch("/api/seed", { method: "POST" });
                onRefresh();
              }}
              className="text-green-600 underline"
            >
              seed sample data
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Name</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Category</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Qty</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Expiry</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Stock</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Recycle Tip</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 text-gray-900">
                  <td className="px-4 py-3 font-semibold text-gray-900">{item.name}</td>
                  <td className="px-4 py-3">
                    <span className="capitalize text-gray-800">{item.category}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-800">
                    {item.quantity} {item.unit}
                    {item.days_of_stock_remaining !== null && (
                      <span className="block text-xs text-gray-600">
                        ~{item.days_of_stock_remaining}d left
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {item.expiry_date ? (
                      <div>
                        <div className="mb-1 text-gray-800">{item.expiry_date}</div>
                        {statusBadge(item.expiry_status)}
                        {item.days_until_expiry !== null && (
                          <span className="ml-1 text-xs text-gray-600">
                            {item.days_until_expiry <= 0
                              ? `${Math.abs(item.days_until_expiry)}d ago`
                              : `in ${item.days_until_expiry}d`}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-500">N/A</span>
                    )}
                  </td>
                  <td className="px-4 py-3">{statusBadge(item.stock_status)}</td>
                  <td className="px-4 py-3 max-w-[250px]">
                    <p className="text-xs text-gray-700 line-clamp-3">
                      {item.recycle_suggestion || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      <button
                        onClick={() => { setEditItem(item); setShowForm(true); }}
                        className="px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded hover:bg-blue-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setUsageItem(item)}
                        className="px-2 py-1 text-xs bg-purple-50 text-purple-700 rounded hover:bg-purple-100"
                      >
                        Log Usage
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="px-2 py-1 text-xs bg-red-50 text-red-700 rounded hover:bg-red-100"
                      >
                        Delete
                      </button>
                      <select
                        onChange={(e) => {
                          if (e.target.value) handleAction(item.id, e.target.value);
                          e.target.value = "";
                        }}
                        className="px-2 py-1 text-xs border rounded"
                        defaultValue=""
                      >
                        <option value="" disabled>Action...</option>
                        <option value="use">Use</option>
                        <option value="donate">Donate</option>
                        <option value="compost">Compost</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// --- Log Usage Modal ---

function UsageModal({
  item,
  onClose,
  onSaved,
}: {
  item: ItemResponse;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [qtyUsed, setQtyUsed] = useState("");
  const [days, setDays] = useState("1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const qty = parseFloat(qtyUsed);
    if (isNaN(qty) || qty <= 0) {
      setError("Quantity used must be greater than 0");
      return;
    }
    if (qty > item.quantity) {
      setError(`Cannot exceed current stock (${item.quantity} ${item.unit})`);
      return;
    }
    const d = parseFloat(days);
    if (isNaN(d) || d <= 0) {
      setError("Days must be greater than 0");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/items/${item.id}/usage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity_used: qty, days: d }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to log usage");
        return;
      }
      onSaved();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  const previewRate =
    parseFloat(qtyUsed) > 0 && parseFloat(days) > 0
      ? (parseFloat(qtyUsed) / parseFloat(days)).toFixed(2)
      : null;

  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl p-6 w-full max-w-sm mx-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-800 text-xl leading-none"
          aria-label="Close"
        >
          &times;
        </button>

        <h2 className="text-lg font-bold text-gray-900 mb-1">Log Usage</h2>
        <p className="text-sm text-gray-600 mb-4">
          {item.name} — {item.quantity} {item.unit} in stock
        </p>

        {error && (
          <div className="bg-red-50 text-red-700 px-3 py-2 rounded mb-3 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1">
              Quantity used ({item.unit})
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max={item.quantity}
              value={qtyUsed}
              onChange={(e) => setQtyUsed(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm text-gray-900"
              placeholder={`e.g. ${Math.min(item.quantity, 5)}`}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1">
              Over how many days
            </label>
            <input
              type="number"
              step="1"
              min="1"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            />
            <p className="text-xs text-gray-600 mt-1">
              Usage rate will update to {previewRate ?? "—"} {item.unit}/day
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm border rounded text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Log Usage"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
