"use client";

import { useState } from "react";
import InventoryTab from "@/components/InventoryTab";
import DashboardTab from "@/components/DashboardTab";
import ReorderTab from "@/components/ReorderTab";
import SuppliersTab from "@/components/SuppliersTab";
import ChatWidget from "@/components/ChatWidget";

type Tab = "inventory" | "dashboard" | "reorder" | "suppliers";

export default function Home() {
  const [tab, setTab] = useState<Tab>("inventory");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey((k) => k + 1);

  const tabs: { key: Tab; label: string }[] = [
    { key: "inventory", label: "Inventory" },
    { key: "dashboard", label: "Dashboard" },
    { key: "reorder", label: "Reorder Suggestions" },
    { key: "suppliers", label: "Suppliers" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-green-700 text-white px-6 py-4 shadow-md">
        <h1 className="text-2xl font-bold">Green-Tech Inventory Assistant</h1>
        <p className="text-green-200 text-sm">
          Track assets, reduce waste, order sustainably
        </p>
      </header>

      <nav className="bg-white border-b px-6">
        <div className="flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? "border-green-600 text-green-700"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {tab === "inventory" && (
          <InventoryTab refreshKey={refreshKey} onRefresh={refresh} />
        )}
        {tab === "dashboard" && <DashboardTab refreshKey={refreshKey} onRefresh={refresh} />}
        {tab === "reorder" && <ReorderTab />}
        {tab === "suppliers" && <SuppliersTab />}
      </main>

      <ChatWidget />
    </div>
  );
}
