"use client";

import { useState, useEffect } from "react";

interface CostData {
  total_inventory_value: number;
  by_category: { category: string; value: number; item_count: number }[];
  top_items: { name: string; value: number }[];
  wasted_value: number;
  reorder_cost_estimate: number;
  daily_burn_rate: number;
  weekly_burn_rate: number;
}

interface Props {
  refreshKey: number;
}

export default function CostPanel({ refreshKey }: Props) {
  const [data, setData] = useState<CostData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const res = await fetch("/api/dashboard/cost");
      setData(await res.json());
      setLoading(false);
    }
    load();
  }, [refreshKey]);

  if (loading || !data) return null;

  // Find the max category value for bar sizing
  const maxCatValue = Math.max(...data.by_category.map((c) => c.value), 1);

  return (
    <div className="bg-white rounded-lg shadow">
      <h2 className="px-4 py-3 font-bold text-lg border-b text-gray-900">
        Cost Overview
      </h2>
      <div className="p-4">
        {/* Top Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <div className="bg-blue-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-blue-700">
              ${data.total_inventory_value.toFixed(2)}
            </div>
            <div className="text-xs font-medium text-blue-600">
              Total Value
            </div>
          </div>
          <div className="bg-red-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-red-700">
              ${data.wasted_value.toFixed(2)}
            </div>
            <div className="text-xs font-medium text-red-600">
              Wasted Value
            </div>
          </div>
          <div className="bg-orange-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-orange-700">
              ${data.daily_burn_rate.toFixed(2)}
            </div>
            <div className="text-xs font-medium text-orange-600">
              Daily Burn Rate
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-green-700">
              ${data.reorder_cost_estimate.toFixed(2)}
            </div>
            <div className="text-xs font-medium text-green-600">
              Reorder Estimate
            </div>
          </div>
        </div>

        {/* Category Breakdown — horizontal bars */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-800 mb-3">
            Value by Category
          </h3>
          <div className="space-y-2">
            {data.by_category.map((cat) => (
              <div key={cat.category} className="flex items-center gap-3">
                <span className="w-24 text-sm font-medium text-gray-800 capitalize">
                  {cat.category}
                </span>
                <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                  <div
                    className="bg-green-500 h-full rounded-full transition-all"
                    style={{
                      width: `${(cat.value / maxCatValue) * 100}%`,
                    }}
                  />
                </div>
                <span className="w-20 text-sm text-right font-medium text-gray-800">
                  ${cat.value.toFixed(2)}
                </span>
                <span className="w-16 text-xs text-right text-gray-600">
                  {cat.item_count} items
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Items */}
        <div>
          <h3 className="text-sm font-semibold text-gray-800 mb-3">
            Top Items by Value
          </h3>
          <div className="space-y-1">
            {data.top_items.map((item, i) => (
              <div
                key={item.name}
                className="flex justify-between py-1 text-sm"
              >
                <span className="text-gray-800">
                  <span className="text-gray-500 mr-2">{i + 1}.</span>
                  {item.name}
                </span>
                <span className="font-medium text-gray-900">
                  ${item.value.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Weekly projection */}
        <div className="mt-4 pt-4 border-t text-sm text-gray-700">
          At the current usage rate, you will spend approximately{" "}
          <span className="font-bold text-gray-900">
            ${data.weekly_burn_rate.toFixed(2)}
          </span>{" "}
          per week on inventory replenishment.
        </div>
      </div>
    </div>
  );
}
