import OpenAI from "openai";

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  perishable: [
    "apple", "banana", "milk", "bread", "cheese", "lettuce", "tomato",
    "yogurt", "egg", "chicken", "fish", "fruit", "vegetable", "meat",
    "juice", "salad", "butter", "cream", "rice", "pasta", "coffee",
    "tea", "sugar", "flour", "oil", "soy", "oat",
  ],
  office: [
    "paper", "pen", "pencil", "stapler", "folder", "tape", "notebook",
    "printer", "ink", "toner", "envelope", "clip", "bag", "label",
    "marker", "eraser", "binder", "sticky",
  ],
  chemical: [
    "bleach", "cleaner", "solvent", "acid", "ammonia", "detergent",
    "sanitizer", "disinfectant", "spray", "soap", "polish",
  ],
  equipment: [
    "drill", "hammer", "saw", "ladder", "generator", "compressor",
    "motor", "pump", "wrench", "scanner", "bulb", "light", "fan",
    "heater", "cooler", "battery", "cable",
  ],
};

const RECYCLE_TIPS: Record<string, string> = {
  perishable:
    "Compost food waste or donate unexpired items to local food banks. Avoid single-use packaging when restocking.",
  office:
    "Recycle paper products. Refill ink cartridges instead of replacing. Use both sides of paper before recycling.",
  chemical:
    "Never pour chemicals down the drain. Take to a hazardous waste facility. Look for eco-friendly alternatives.",
  equipment:
    "Repair before replacing. Donate working equipment. Recycle metals and electronics at certified e-waste centers.",
};

const MODEL = "gpt-5-mini";

function fallbackCategorize(name: string): string | null {
  const lower = name.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return category;
    }
  }
  return null;
}

function fallbackRecycleTip(category: string): string {
  return (
    RECYCLE_TIPS[category] ||
    "Consider reusing or recycling this item responsibly."
  );
}

/**
 * Singleton Azure OpenAI client — mirrors the Python llm_chat pattern:
 *   Client(base_url=AZURE_OPENAI_ENDPOINT, api_key=AZURE_OPENAI_API_KEY)
 */
export function getClient(): OpenAI | null {
  const baseURL = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  if (!baseURL || !apiKey || apiKey.trim() === "") return null;
  return new OpenAI({ baseURL, apiKey });
}

export async function categorizeAndSuggest(
  name: string,
  userCategory: string
): Promise<{ category: string; recycle_suggestion: string }> {
  const client = getClient();
  if (!client) {
    const cat = fallbackCategorize(name) || userCategory;
    return { category: cat, recycle_suggestion: fallbackRecycleTip(cat) };
  }

  try {
    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content:
            'You are a green-tech inventory assistant. Given an item name and its current category, respond with JSON: {"category": "...", "recycle_suggestion": "..."}. Category must be one of: perishable, office, chemical, equipment. The recycle suggestion should be an eco-friendly disposal or reuse tip, 1-2 sentences.',
        },
        {
          role: "user",
          content: `Item: ${name}, Current category: ${userCategory}`,
        },
      ],

      max_completion_tokens: 1024,
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    const validCategories = ["perishable", "office", "chemical", "equipment"];
    const cat = validCategories.includes(result.category)
      ? result.category
      : userCategory;
    return {
      category: cat,
      recycle_suggestion: result.recycle_suggestion || fallbackRecycleTip(cat),
    };
  } catch {
    const cat = fallbackCategorize(name) || userCategory;
    return { category: cat, recycle_suggestion: fallbackRecycleTip(cat) };
  }
}

export async function generateReorderReasoning(
  itemName: string,
  supplierName: string,
  urgencyDays: number,
  price: number,
  isSustainable: boolean
): Promise<string> {
  const client = getClient();
  if (!client) {
    return fallbackReorderReason(
      itemName,
      supplierName,
      urgencyDays,
      price,
      isSustainable
    );
  }

  try {
    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content:
            "You are a sustainable procurement advisor. Explain in 1-2 sentences why this supplier is the best reorder choice. Consider urgency, cost, and sustainability.",
        },
        {
          role: "user",
          content: `Item: ${itemName}, Supplier: ${supplierName}, Delivery: arrives before ${urgencyDays.toFixed(0)} day deadline, Price: $${price.toFixed(2)}/unit, Sustainable: ${isSustainable}`,
        },
      ],

      max_completion_tokens: 1024,
    });

    return response.choices[0].message.content?.trim() || fallbackReorderReason(itemName, supplierName, urgencyDays, price, isSustainable);
  } catch {
    return fallbackReorderReason(
      itemName,
      supplierName,
      urgencyDays,
      price,
      isSustainable
    );
  }
}

function fallbackReorderReason(
  itemName: string,
  supplierName: string,
  urgencyDays: number,
  price: number,
  isSustainable: boolean
): string {
  const tag = isSustainable ? " (eco-certified)" : "";
  return `Recommended ${supplierName}${tag} for ${itemName}: delivers within the ${urgencyDays.toFixed(0)}-day window at $${price.toFixed(2)}/unit.`;
}

export async function batchReorderSummary(
  suggestions: Array<{
    item_name: string;
    supplier_name: string;
    price_per_unit: number;
    delivery_days: number;
  }>
): Promise<string> {
  if (!suggestions.length) return "No reorder suggestions at this time.";

  const client = getClient();
  if (!client) {
    return fallbackBatchSummary(suggestions);
  }

  try {
    const itemsText = suggestions
      .map(
        (s) =>
          `- ${s.item_name}: ${s.supplier_name} ($${s.price_per_unit.toFixed(2)}, ${s.delivery_days}d delivery)`
      )
      .join("\n");

    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: "system",
          content:
            "Summarize these reorder suggestions in 2-3 sentences. Highlight any cost-saving batch opportunities where multiple items come from the same supplier.",
        },
        { role: "user", content: itemsText },
      ],

      max_completion_tokens: 1024,
    });

    return response.choices[0].message.content?.trim() || fallbackBatchSummary(suggestions);
  } catch {
    return fallbackBatchSummary(suggestions);
  }
}

function fallbackBatchSummary(
  suggestions: Array<{ supplier_name: string }>
): string {
  const counts: Record<string, number> = {};
  for (const s of suggestions) {
    counts[s.supplier_name] = (counts[s.supplier_name] || 0) + 1;
  }
  const batches = Object.entries(counts)
    .filter(([, count]) => count > 1)
    .map(([name, count]) => `${name} (${count} items)`);

  if (batches.length) {
    return `Consider batching orders: ${batches.join(", ")} to save on shipping.`;
  }
  return "Each item has a different optimal supplier. Review individual suggestions above.";
}
