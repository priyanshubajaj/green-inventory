"use client";

import { useState, useEffect } from "react";
import { SupplierResponse } from "@/lib/types";

export default function SuppliersTab() {
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("1");
  const [isSustainable, setIsSustainable] = useState(false);
  const [rating, setRating] = useState("4.0");
  const [error, setError] = useState("");
  const [fetchKey, setFetchKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const res = await fetch("/api/suppliers");
      if (!cancelled) {
        setSuppliers(await res.json());
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [fetchKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Name is required");
      return;
    }

    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        delivery_days: parseInt(deliveryDays),
        is_sustainable: isSustainable,
        rating: parseFloat(rating) || null,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to add");
      return;
    }

    setName("");
    setDeliveryDays("1");
    setIsSustainable(false);
    setRating("4.0");
    setShowForm(false);
    setFetchKey((k) => k + 1);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold">Suppliers</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
        >
          {showForm ? "Cancel" : "+ Add Supplier"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-4 mb-4">
          {error && (
            <div className="bg-red-50 text-red-700 px-3 py-2 rounded mb-3 text-sm">{error}</div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Name *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                className="w-full border rounded px-3 py-2 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Delivery Days *</label>
              <input type="number" min="0" value={deliveryDays} onChange={(e) => setDeliveryDays(e.target.value)}
                className="w-full border rounded px-3 py-2 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Rating</label>
              <input type="number" step="0.1" min="0" max="5" value={rating} onChange={(e) => setRating(e.target.value)}
                className="w-full border rounded px-3 py-2 text-sm text-gray-900" />
            </div>
            <div className="flex items-end gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isSustainable} onChange={(e) => setIsSustainable(e.target.checked)} />
                Eco-certified
              </label>
              <button type="submit" className="ml-auto bg-green-600 text-white px-4 py-2 rounded text-sm">
                Add
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-700">Loading...</div>
        ) : suppliers.length === 0 ? (
          <div className="p-8 text-center text-gray-700">
            No suppliers. Add one or{" "}
            <button
              onClick={async () => {
                await fetch("/api/seed", { method: "POST" });
                setFetchKey((k) => k + 1);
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
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Delivery</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Rating</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-800">Sustainable</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50 text-gray-900">
                  <td className="px-4 py-3 font-semibold text-gray-900">{s.name}</td>
                  <td className="px-4 py-3 text-gray-800">{s.delivery_days} day(s)</td>
                  <td className="px-4 py-3 text-gray-800">{s.rating?.toFixed(1) || "—"}</td>
                  <td className="px-4 py-3">
                    {s.is_sustainable ? (
                      <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs font-medium">Yes</span>
                    ) : (
                      <span className="text-gray-600">No</span>
                    )}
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
