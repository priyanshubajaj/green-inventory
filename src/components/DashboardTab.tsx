"use client";

import { useState, useEffect } from "react";
import { ItemResponse, WasteSummary } from "@/lib/types";
import CostPanel from "./CostPanel";

interface ExpiryData {
  expired: ItemResponse[];
  warning: ItemResponse[];
  ok: ItemResponse[];
  summary: { total: number; expired_count: number; warning_count: number; ok_count: number };
}

interface DepletionData {
  critical: ItemResponse[];
  low: ItemResponse[];
  ok: ItemResponse[];
  summary: { total_tracked: number; critical_count: number; low_count: number };
}

interface Props {
  refreshKey: number;
  onRefresh: () => void;
}

export default function DashboardTab({ refreshKey, onRefresh }: Props) {
  const [expiry, setExpiry] = useState<ExpiryData | null>(null);
  const [waste, setWaste] = useState<WasteSummary | null>(null);
  const [depletion, setDepletion] = useState<DepletionData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [expiryRes, wasteRes, depletionRes] = await Promise.all([
        fetch("/api/dashboard/expiry"),
        fetch("/api/dashboard/waste"),
        fetch("/api/dashboard/depletion"),
      ]);
      setExpiry(await expiryRes.json());
      setWaste(await wasteRes.json());
      setDepletion(await depletionRes.json());
      setLoading(false);
    }
    load();
  }, [refreshKey]);

  const handleAction = async (id: string, action: string) => {
    await fetch(`/api/items/${id}/action?action=${action}`, { method: "POST" });
    onRefresh();
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-700">Loading dashboard...</div>;
  }

  const sustainabilityScore = waste
    ? Math.round((1 - waste.waste_rate) * 100)
    : 100;

  const scoreColor =
    sustainabilityScore >= 80
      ? "text-green-600"
      : sustainabilityScore >= 50
        ? "text-yellow-600"
        : "text-red-600";

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4 text-center">
          <div className="text-3xl font-bold text-gray-800">{expiry?.summary.total || 0}</div>
          <div className="text-sm font-medium text-gray-700">Total Items</div>
        </div>
        <div className="bg-red-50 rounded-lg shadow p-4 text-center">
          <div className="text-3xl font-bold text-red-600">{expiry?.summary.expired_count || 0}</div>
          <div className="text-sm font-medium text-red-700">Expired</div>
        </div>
        <div className="bg-yellow-50 rounded-lg shadow p-4 text-center">
          <div className="text-3xl font-bold text-yellow-600">{expiry?.summary.warning_count || 0}</div>
          <div className="text-sm font-medium text-yellow-700">Expiring Soon</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 text-center">
          <div className={`text-3xl font-bold ${scoreColor}`}>{sustainabilityScore}%</div>
          <div className="text-sm font-medium text-gray-700">Sustainability Score</div>
        </div>
      </div>

      {/* Expiry Alerts */}
      <div className="bg-white rounded-lg shadow">
        <h2 className="px-4 py-3 font-bold text-lg border-b">Expiry Tracking</h2>
        <div className="p-4">
          {expiry && expiry.expired.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-red-600 mb-2">Expired</h3>
              <div className="grid gap-2">
                {expiry.expired.map((item) => (
                  <div key={item.id} className="flex items-center justify-between bg-red-50 rounded p-3">
                    <div>
                      <span className="font-semibold text-gray-900">{item.name}</span>
                      <span className="text-sm text-gray-700 ml-2">
                        {item.quantity} {item.unit} — expired {Math.abs(item.days_until_expiry || 0)} days ago
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => handleAction(item.id, "donate")}
                        className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded hover:bg-blue-200">Donate</button>
                      <button onClick={() => handleAction(item.id, "compost")}
                        className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded hover:bg-green-200">Compost</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {expiry && expiry.warning.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-yellow-600 mb-2">Expiring Soon (within 3 days)</h3>
              <div className="grid gap-2">
                {expiry.warning.map((item) => (
                  <div key={item.id} className="flex items-center justify-between bg-yellow-50 rounded p-3">
                    <div>
                      <span className="font-semibold text-gray-900">{item.name}</span>
                      <span className="text-sm text-gray-700 ml-2">
                        {item.quantity} {item.unit} — expires in {item.days_until_expiry} day(s)
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => handleAction(item.id, "use")}
                        className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded hover:bg-green-200">Use Now</button>
                      <button onClick={() => handleAction(item.id, "donate")}
                        className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded hover:bg-blue-200">Donate</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {expiry && expiry.expired.length === 0 && expiry.warning.length === 0 && (
            <p className="text-gray-700 text-sm">All items have healthy expiry dates.</p>
          )}
        </div>
      </div>

      {/* Depletion Forecast */}
      <div className="bg-white rounded-lg shadow">
        <h2 className="px-4 py-3 font-bold text-lg border-b">Depletion Forecast</h2>
        <div className="p-4">
          {depletion && depletion.critical.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-red-600 mb-2">Critical (&lt; 3 days)</h3>
              <div className="grid gap-2">
                {depletion.critical.map((item) => (
                  <div key={item.id} className="bg-red-50 rounded p-3">
                    <span className="font-semibold text-gray-900">{item.name}</span>
                    <span className="text-sm text-gray-700 ml-2">
                      {item.quantity} {item.unit} remaining — runs out in ~{item.days_of_stock_remaining} day(s)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {depletion && depletion.low.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-yellow-600 mb-2">Low (&lt; 7 days)</h3>
              <div className="grid gap-2">
                {depletion.low.map((item) => (
                  <div key={item.id} className="bg-yellow-50 rounded p-3">
                    <span className="font-semibold text-gray-900">{item.name}</span>
                    <span className="text-sm text-gray-700 ml-2">
                      {item.quantity} {item.unit} remaining — runs out in ~{item.days_of_stock_remaining} day(s)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {depletion && depletion.critical.length === 0 && depletion.low.length === 0 && (
            <p className="text-gray-700 text-sm">All tracked items have sufficient stock.</p>
          )}
        </div>
      </div>

      {/* Waste Summary */}
      <div className="bg-white rounded-lg shadow">
        <h2 className="px-4 py-3 font-bold text-lg border-b">Waste Tracker</h2>
        <div className="p-4">
          {waste && waste.wasted_items > 0 ? (
            <div>
              <p className="text-sm text-gray-800 mb-2">
                {waste.wasted_items} of {waste.total_items} items wasted ({Math.round(waste.waste_rate * 100)}% waste rate)
              </p>
              <div className="grid gap-2">
                {waste.wasted_list.map((w) => (
                  <div key={w.id} className="bg-gray-50 rounded p-2 text-sm">
                    <span className="font-semibold text-gray-900">{w.name}</span>
                    <span className="text-gray-600 ml-2">expired {w.expiry_date}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-green-600 text-sm font-medium">No waste recorded. Great job!</p>
          )}
        </div>
      </div>

      {/* Cost Overview */}
      <CostPanel refreshKey={refreshKey} />
    </div>
  );
}
