import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/database";
import { enrichItem } from "@/lib/enrich";
import { ItemRow } from "@/lib/types";
import { getClient } from "@/lib/ai-service";

function getInventoryContext(): string {
  const db = getDb();
  const items = (db.prepare("SELECT * FROM items WHERE is_finished = 0").all() as ItemRow[]).map(enrichItem);
  const allItems = (db.prepare("SELECT * FROM items").all() as ItemRow[]).map(enrichItem);

  const totalValue = items.reduce((sum, i) => sum + i.total_value, 0);
  const expired = items.filter((i) => i.expiry_status === "expired");
  const warning = items.filter((i) => i.expiry_status === "warning");
  const lowStock = items.filter((i) => i.stock_status === "low");
  const wasted = allItems.filter((i) => i.wasted);

  const suppliers = db.prepare("SELECT * FROM suppliers").all() as Array<{ name: string; delivery_days: number; is_sustainable: number }>;

  return `Current Inventory (${items.length} active items, total value $${totalValue.toFixed(2)}):
${items.map((i) => `- ${i.name}: ${i.quantity} ${i.unit} @ $${i.cost_per_unit}/${i.unit}, category=${i.category}, expiry=${i.expiry_date || "none"}, expiry_status=${i.expiry_status}, stock_status=${i.stock_status}, days_until_expiry=${i.days_until_expiry ?? "N/A"}, days_of_stock=${i.days_of_stock_remaining ?? "N/A"}, usage=${i.usage_rate_per_day}/${i.unit}/day`).join("\n")}

Expired items: ${expired.length > 0 ? expired.map((i) => i.name).join(", ") : "none"}
Expiring soon: ${warning.length > 0 ? warning.map((i) => `${i.name} (${i.days_until_expiry}d)`).join(", ") : "none"}
Low stock: ${lowStock.length > 0 ? lowStock.map((i) => `${i.name} (~${i.days_of_stock_remaining}d left)`).join(", ") : "none"}
Wasted items: ${wasted.length}

Suppliers: ${suppliers.map((s) => `${s.name} (${s.delivery_days}d delivery, ${s.is_sustainable ? "eco-certified" : "standard"})`).join(", ")}`;
}

function fallbackAnswer(message: string): string {
  const lower = message.toLowerCase();

  const db = getDb();
  const items = (db.prepare("SELECT * FROM items WHERE is_finished = 0").all() as ItemRow[]).map(enrichItem);

  if (lower.includes("expir")) {
    const expired = items.filter((i) => i.expiry_status === "expired");
    const warning = items.filter((i) => i.expiry_status === "warning");
    if (expired.length === 0 && warning.length === 0) return "No items are currently expired or expiring soon.";
    let msg = "";
    if (expired.length > 0) msg += `Expired: ${expired.map((i) => i.name).join(", ")}. `;
    if (warning.length > 0) msg += `Expiring soon: ${warning.map((i) => `${i.name} (${i.days_until_expiry}d)`).join(", ")}.`;
    return msg;
  }

  if (lower.includes("low stock") || lower.includes("running out") || lower.includes("depleting")) {
    const low = items.filter((i) => i.stock_status === "low" || i.stock_status === "out");
    if (low.length === 0) return "All items have sufficient stock levels.";
    return `Low/out of stock: ${low.map((i) => `${i.name} (~${i.days_of_stock_remaining ?? 0}d remaining)`).join(", ")}`;
  }

  if (lower.includes("cost") || lower.includes("value") || lower.includes("worth") || lower.includes("spend")) {
    const totalValue = items.reduce((sum, i) => sum + i.total_value, 0);
    const byCategory: Record<string, number> = {};
    for (const i of items) {
      byCategory[i.category] = (byCategory[i.category] || 0) + i.total_value;
    }
    const breakdown = Object.entries(byCategory).map(([cat, val]) => `${cat}: $${val.toFixed(2)}`).join(", ");
    return `Total inventory value: $${totalValue.toFixed(2)}. Breakdown — ${breakdown}.`;
  }

  if (lower.includes("waste")) {
    const allItems = (db.prepare("SELECT * FROM items").all() as ItemRow[]).map(enrichItem);
    const wasted = allItems.filter((i) => i.wasted);
    if (wasted.length === 0) return "No waste recorded. Great sustainability score!";
    const wasteValue = wasted.reduce((sum, i) => sum + i.total_value, 0);
    return `${wasted.length} items wasted (${wasted.map((i) => i.name).join(", ")}), representing $${wasteValue.toFixed(2)} in lost value.`;
  }

  if (lower.includes("recycle") || lower.includes("dispose") || lower.includes("disposal") || lower.includes("reuse")) {
    // Check if asking about a specific item
    const match = items.find((i) => lower.includes(i.name.toLowerCase()));
    if (match && match.recycle_suggestion) {
      return `${match.name}: ${match.recycle_suggestion}`;
    }
    // General recycling tips
    const tips = items
      .filter((i) => i.recycle_suggestion)
      .map((i) => `- ${i.name}: ${i.recycle_suggestion}`);
    if (tips.length > 0) return `Recycling tips:\n${tips.join("\n")}`;
    return "No recycling tips available yet. Tips are generated when items are added.";
  }

  if (lower.includes("how many") || lower.includes("total") || lower.includes("count")) {
    return `There are ${items.length} active items in inventory across ${[...new Set(items.map((i) => i.category))].length} categories.`;
  }

  if (lower.includes("suggest") || lower.includes("reorder") || lower.includes("order")) {
    const low = items.filter((i) => i.stock_status === "low" || i.stock_status === "out" || (i.days_until_expiry !== null && i.days_until_expiry <= 3));
    if (low.length === 0) return "All items are well-stocked. No reorders needed right now.";
    return `Items that may need reordering soon: ${low.map((i) => i.name).join(", ")}. Check the Reorder Suggestions tab for supplier recommendations.`;
  }

  return `I can help with questions about your inventory. Try asking about:\n- Expiring items\n- Low stock alerts\n- Inventory cost/value\n- Waste tracking\n- Recycling/disposal tips\n- Reorder suggestions\n- Item counts`;
}

export async function POST(request: NextRequest) {
  const { message, history } = await request.json();

  if (!message || typeof message !== "string") {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  const inventoryContext = getInventoryContext();

  const client = getClient();
  if (!client) {
    return NextResponse.json({
      reply: fallbackAnswer(message),
      source: "fallback",
    });
  }

  try {
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      {
        role: "system",
        content: `You are a helpful Green-Tech Inventory Assistant chatbot. You help users understand their inventory, track waste, manage costs, and make sustainable decisions.

Here is the current inventory data:
${inventoryContext}

Answer questions concisely based on this data. If asked about reordering, consider supplier delivery times and sustainability. If asked about costs, use the cost_per_unit data. Always be helpful and sustainability-focused. Keep answers to 2-4 sentences.`,
      },
    ];

    // Add history (last 10 messages)
    if (Array.isArray(history)) {
      for (const h of history.slice(-10)) {
        messages.push({ role: h.role, content: h.content });
      }
    }

    messages.push({ role: "user", content: message });

    const response = await client.chat.completions.create({
      model: "gpt-5-mini",
      messages,

      max_completion_tokens: 1024,
    });

    return NextResponse.json({
      reply: response.choices[0].message.content?.trim() || fallbackAnswer(message),
      source: "ai",
    });
  } catch {
    return NextResponse.json({
      reply: fallbackAnswer(message),
      source: "fallback",
    });
  }
}
