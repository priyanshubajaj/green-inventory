# Green-Tech Inventory Assistant

AI-powered inventory management tool that helps small businesses track assets, predict expiry and depletion, reduce waste, and make sustainable procurement decisions.

**Candidate Name:** Priyanshu

**Scenario Chosen:** Scenario 1 — Green-Tech Inventory Assistant

**Estimated Time Spent:** ~5 hours

**Demo Video:** [Watch on YouTube](https://youtu.be/bgDFW1WCZ7o)

---

## Quick Start

### Prerequisites
- Node.js >= 18
- npm
- (Optional) Azure OpenAI API key for AI features — the app works fully without it using rule-based fallbacks

### Run Commands
```bash
git clone <repo-url>
cd green-inventory
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local and add your Azure OpenAI credentials (optional)

# Start dev server
npm run dev
# Open http://localhost:3000

# Seed sample data (while dev server is running)
curl -X POST http://localhost:3000/api/seed
```

### Test Commands
```bash
npm test
```

---

## Architecture

```
Next.js 16 (App Router)
├── Frontend (React 19 + TypeScript + Tailwind CSS)
│   ├── Inventory Tab — CRUD, search, filter, sort, log usage, CSV import/export
│   ├── Dashboard Tab — Expiry alerts, depletion forecast, waste tracker, cost overview
│   ├── Reorder Tab — AI-powered supplier recommendations
│   ├── Suppliers Tab — Manage suppliers
│   └── Chat Widget — Natural language queries about inventory
│
├── API Routes (Next.js Route Handlers)
│   ├── /api/items — CRUD + search/filter
│   ├── /api/items/[id]/action — Use/Donate/Compost actions
│   ├── /api/items/[id]/usage — Log consumption + update usage rate
│   ├── /api/items/export — CSV export
│   ├── /api/items/import — CSV import with validation
│   ├── /api/dashboard/* — Expiry, waste, depletion, cost endpoints
│   ├── /api/chat — AI chatbot with inventory context
│   ├── /api/suppliers — Supplier management
│   ├── /api/suggestions/reorder — Smart reorder engine
│   └── /api/seed — Load sample data
│
├── SQLite (better-sqlite3)
│   ├── items — Inventory with expiry dates, usage rates, costs
│   ├── suppliers — Vendor info with sustainability flags
│   └── supplier_items — Pricing and availability links
│
└── AI Service (Azure OpenAI gpt-5-mini + rule-based fallbacks)
    ├── categorizeAndSuggest() — Auto-categorize + recycling tips
    ├── generateReorderReasoning() — Explain supplier recommendations
    ├── batchReorderSummary() — Identify batching opportunities
    └── chat — Full inventory-aware conversational AI
```

---

## Features

### 1. Inventory CRUD + Search/Filter (Core Flow)
- Add, edit, delete items with full validation
- Search by name, filter by category/expiry status/stock status
- Sort by name, expiry date, quantity, or category
- CSV export (all items + computed fields) and CSV import with per-row validation

### 2. Log Usage
- Log actual consumption: quantity used over N days
- Auto-recalculates `usage_rate_per_day` from real data
- Depletion forecasts become more accurate over time
- Items auto-mark as finished when stock hits zero

### 3. Expiry Tracking
- Color-coded status: **Red** (expired), **Yellow** (< 3 days), **Green** (ok)
- Action buttons: Use Now, Donate, Compost
- Auto-detection of expired items as waste

### 4. Depletion Forecast
- Predicts when items run out: `days_remaining = quantity / usage_rate_per_day`
- Critical (< 3 days) and Low (< 7 days) alerts

### 5. Waste Tracking + Sustainability Score
- Auto-marks expired unfinished items as waste
- Sustainability score: `100% - waste_rate`
- Tracks wasted monetary value

### 6. Cost Overview
- Total inventory value, daily/weekly burn rate
- Value breakdown by category with visual bars
- Top 5 items by value
- Reorder cost estimate for urgent items

### 7. Smart Reorder Suggestions
- Algorithm: `urgency = min(days_to_runout, days_to_expiry)`
- Scores suppliers on: deliverability (+100 if within deadline), sustainability (+20), cost, rating
- AI generates human-readable reasoning for each recommendation (parallelized)
- Batch summary identifies same-supplier savings

### 8. AI Chat Widget
- Natural language interface to query inventory data
- Handles: expiry, stock, cost, waste, recycling, reorder questions
- Full conversation history support

### 9. AI Integration + Fallback

| Feature | With AI (Azure OpenAI) | Fallback (rule-based) |
|---------|----------------------|----------------------|
| Categorize item | gpt-5-mini classifies into category | Keyword matching (milk->perishable, paper->office) |
| Recycling tip | Item-specific eco disposal advice | Tip lookup per category |
| Reorder reasoning | Natural language explanation | Template: "Recommended X for Y at $Z/unit" |
| Batch summary | Identifies batching opportunities | Counts repeated suppliers |
| Chat | Conversational AI with full inventory context | Keyword pattern matching (expiry, cost, waste, etc.) |

**Fallback triggers:** Missing API credentials, network error, or API failure — all handled via try/catch with graceful degradation. The app is fully functional without any AI API key.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| Frontend | React 19 + Tailwind CSS v4 |
| Database | SQLite (better-sqlite3, WAL mode) |
| AI | Azure OpenAI gpt-5-mini |
| Testing | Vitest (10 tests — 7 unit + 3 integration) |

---

## Design Decisions

1. **Next.js over separate frontend/backend** — Single project, shared types, API routes colocated with pages. Simpler deployment.

2. **SQLite over Postgres** — Zero config, file-based, perfect for a demo. No external service needed.

3. **Raw SQL over ORM** — Only 3 tables. Direct SQL is faster to write and easier to debug for this scope.

4. **Computed fields at runtime** — Expiry status and stock status are calculated per-request, not stored. Avoids stale data without needing cron jobs.

5. **AI fallback as separate code path** — Not a degraded version of AI output. The keyword categorizer and static tips are deterministic and testable independently.

6. **Reorder algorithm uses min(runout, expiry)** — Captures both concerns: an item might have stock but be expiring, or have shelf life but be running out.

7. **Parallel AI calls for reorder** — All supplier reasoning LLM calls fire concurrently via `Promise.all` instead of sequentially, cutting response time significantly.

---

## Synthetic Data

- `data/seed_inventory.json` — 8 items for a small cafe (mix of expired, expiring soon, low stock, healthy) with item-specific recycling tips
- `data/seed_suppliers.json` — 4 suppliers with varying delivery times, prices, and sustainability flags; 9 supplier-item links

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/items` | List items (supports ?search, ?category, ?expiry_status, ?stock_status, ?sort_by, ?sort_order) |
| POST | `/api/items` | Create item (triggers AI categorization + recycling tip) |
| GET | `/api/items/:id` | Get single item |
| PUT | `/api/items/:id` | Update item |
| DELETE | `/api/items/:id` | Delete item |
| POST | `/api/items/:id/action?action=use\|donate\|compost` | Mark item action |
| POST | `/api/items/:id/usage` | Log usage (deducts stock, updates usage rate) |
| GET | `/api/items/export` | Export inventory as CSV |
| POST | `/api/items/import` | Import items from CSV |
| GET | `/api/dashboard/expiry` | Expiry tracking grouped by status |
| GET | `/api/dashboard/waste` | Waste summary + auto-marks expired items |
| GET | `/api/dashboard/depletion` | Depletion forecast grouped by urgency |
| GET | `/api/dashboard/cost` | Cost overview (value, burn rate, reorder estimate) |
| POST | `/api/chat` | AI chatbot with inventory context |
| GET | `/api/suppliers` | List suppliers |
| POST | `/api/suppliers` | Add supplier |
| GET | `/api/suppliers/items` | List supplier-item links |
| POST | `/api/suppliers/items` | Add supplier-item link |
| GET | `/api/suggestions/reorder` | Smart reorder suggestions with AI reasoning |
| POST | `/api/seed` | Seed database with sample data |

---

## AI Disclosure

- **Did you use an AI assistant?** Yes — AI coding assistant for code generation, debugging, and iteration
- **How did you verify suggestions?** Reviewed all generated code line by line, ran the full test suite (10 tests), manually tested every API endpoint with curl, and verified UI behavior in the browser
- **Example of a rejected suggestion:** The AI initially used `useCallback` + `useEffect` for data fetching in React components, which violated Next.js 16's ESLint rule `react-hooks/set-state-in-effect`. I refactored all three affected components to use inline async functions within `useEffect` with cleanup flags, matching the pattern recommended by the framework's docs.

---

## Tradeoffs & Prioritization

### What was cut to stay within the timebox
- Offline/PWA support
- User authentication / multi-user
- Photo-based inventory scanning (Visual Asset Scanning)
- Real supplier API integrations
- Historical waste analytics with time-series charts

### What I'd build next
- PWA with IndexedDB for offline mode
- Barcode/QR scanning for quick item entry
- Email/push notifications for expiry alerts
- Historical waste and cost analytics with charts
- Multi-location inventory support

### Known limitations
- Single-user (no auth)
- SQLite is not suitable for concurrent multi-user production use
- Supplier data is manually entered (no external API integration)
- AI features require Azure OpenAI API key; fallbacks are simpler but fully functional
- Reasoning model (gpt-5-mini) requires higher token limits — reorder page takes ~10-12s with AI enabled
