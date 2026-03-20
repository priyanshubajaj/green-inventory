"use client";

import { useState } from "react";
import { ItemResponse } from "@/lib/types";

interface Props {
  item: ItemResponse | null;
  onSave: () => void;
  onCancel: () => void;
}

export default function ItemForm({ item, onSave, onCancel }: Props) {
  const [name, setName] = useState(item?.name || "");
  const [category, setCategory] = useState(item?.category || "perishable");
  const [quantity, setQuantity] = useState(item?.quantity?.toString() || "");
  const [unit, setUnit] = useState(item?.unit || "pcs");
  const [expiryDate, setExpiryDate] = useState(item?.expiry_date || "");
  const [usageRate, setUsageRate] = useState(item?.usage_rate_per_day?.toString() || "0");
  const [costPerUnit, setCostPerUnit] = useState(item?.cost_per_unit?.toString() || "0");
  const [notes, setNotes] = useState(item?.notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEdit = !!item;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty < 0) {
      setError("Quantity must be a non-negative number");
      return;
    }
    const rate = parseFloat(usageRate);
    if (isNaN(rate) || rate < 0) {
      setError("Usage rate must be a non-negative number");
      return;
    }

    setSaving(true);
    try {
      const cost = parseFloat(costPerUnit);
      const payload = {
        name: name.trim(),
        category,
        quantity: qty,
        unit,
        expiry_date: expiryDate || null,
        usage_rate_per_day: rate,
        cost_per_unit: isNaN(cost) ? 0 : cost,
        notes: notes.trim(),
      };

      const url = isEdit ? `/api/items/${item.id}` : "/api/items";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to save");
        return;
      }

      onSave();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2 className="text-lg font-bold mb-4 text-gray-900">
        {isEdit ? "Edit Item" : "Add New Item"}
      </h2>

      {error && (
        <div className="bg-red-50 text-red-700 px-3 py-2 rounded mb-4 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="block text-sm font-medium mb-1 text-gray-800">Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            placeholder="e.g. Organic Apples"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">Category *</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
          >
            <option value="perishable">Perishable</option>
            <option value="office">Office</option>
            <option value="chemical">Chemical</option>
            <option value="equipment">Equipment</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">Unit *</label>
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
          >
            <option value="kg">kg</option>
            <option value="pcs">pcs</option>
            <option value="liters">liters</option>
            <option value="units">units</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">Quantity *</label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">Expiry Date</label>
          <input
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">
            Usage Rate (per day)
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={usageRate}
            onChange={(e) => setUsageRate(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            placeholder="e.g. 0.5"
          />
          <p className="text-xs text-gray-600 mt-1">
            Used per day (for depletion forecast)
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1 text-gray-800">
            Cost per Unit ($)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={costPerUnit}
            onChange={(e) => setCostPerUnit(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            placeholder="e.g. 3.50"
          />
          <p className="text-xs text-gray-600 mt-1">
            Price per unit (for cost tracking)
          </p>
        </div>

        <div className="col-span-2">
          <label className="block text-sm font-medium mb-1 text-gray-800">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border rounded px-3 py-2 text-sm text-gray-900"
            rows={2}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm border rounded text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : isEdit ? "Update" : "Add Item"}
        </button>
      </div>
    </form>
  );
}
