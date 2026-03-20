"use client";

import { useState, useEffect } from "react";
import { ReorderResponse } from "@/lib/types";

export default function ReorderTab() {
  const [data, setData] = useState<ReorderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchKey, setFetchKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const res = await fetch("/api/suggestions/reorder");
      if (!cancelled) {
        setData(await res.json());
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [fetchKey]);

  if (loading) {
    return (
      <div className="text-center py-12 text-gray-700">
        Generating reorder suggestions...
      </div>
    );
  }

  if (!data || data.suggestions.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center text-gray-700">
        No reorder suggestions. All items have sufficient stock and are not expiring soon.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Batch Summary */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <h3 className="font-bold text-green-900 mb-1">AI Summary</h3>
        <p className="text-sm text-green-800">{data.batch_summary}</p>
        <div className="flex justify-between items-center mt-2">
          <span className="text-xs text-green-700">
            Generated at {new Date(data.generated_at).toLocaleString()}
          </span>
          <button
            onClick={() => setFetchKey((k) => k + 1)}
            className="text-xs text-green-600 underline hover:text-green-800"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Suggestion Cards */}
      <div className="grid gap-4">
        {data.suggestions.map((s) => (
          <div key={s.item_id} className="bg-white rounded-lg shadow p-4">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-bold text-lg text-gray-900">{s.item_name}</h3>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-xs font-medium mt-1 ${
                    s.urgency_days <= 2
                      ? "bg-red-100 text-red-700"
                      : s.urgency_days <= 5
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-green-100 text-green-700"
                  }`}
                >
                  {s.urgency_days <= 0
                    ? "CRITICAL — needed now"
                    : `Needs reorder in ${s.urgency_days} days`}
                </span>
              </div>
            </div>

            <div className="bg-gray-50 rounded p-3 mt-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-semibold text-gray-900">{s.supplier_name}</span>
                {s.is_sustainable && (
                  <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                    Eco-certified
                  </span>
                )}
              </div>
              <div className="text-sm text-gray-800 space-y-1">
                <div>Price: <span className="font-medium">${s.price_per_unit.toFixed(2)}</span> / unit</div>
                <div>Delivery: <span className="font-medium">{s.delivery_days} day(s)</span></div>
              </div>
            </div>

            <p className="text-sm text-gray-700 mt-3 italic">{s.reason}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
