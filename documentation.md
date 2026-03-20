# Design Documentation — Green-Tech Inventory Assistant

## Problem Statement

Small businesses and community organizations struggle to manage physical assets and reduce waste. Manual tracking is error-prone, and without data-driven insights, organizations over-purchase supplies that eventually expire. Enterprise solutions are too complex and expensive for smaller, sustainability-minded teams.

## Solution Overview

A lightweight, AI-powered inventory assistant that:
- Tracks assets with expiry dates and usage rates
- Predicts when items will run out (depletion forecast)
- Auto-detects waste from expired unused items
- Recommends sustainable procurement alternatives with supplier scoring
- Provides a natural language chat interface for inventory queries

---

## Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Framework | Next.js 16 (App Router) | Single project, shared types, API routes colocated with pages |
| Language | TypeScript (strict) | Compile-time safety, self-documenting interfaces |
| Frontend | React 19 + Tailwind CSS v4 | Component model + utility-first styling |
| Database | SQLite (better-sqlite3) | Zero config, file-based, no external service |
| AI | Azure OpenAI gpt-5-mini | Reasoning model for nuanced categorization + advice |
| Validation | Zod + DSPy-inspired assertions | Structured output validation with retry |
| Testing | Vitest | Fast, native TypeScript support |

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  React Frontend                  │
│  InventoryTab │ DashboardTab │ ReorderTab │ Chat │
└──────────────────────┬──────────────────────────┘
                       │ fetch()
┌──────────────────────▼──────────────────────────┐
│              Next.js API Routes                  │
│  /api/items  /api/dashboard/*  /api/chat  ...    │
└──────┬───────────────┬──────────────────────────┘
       │               │
┌──────▼──────┐  ┌─────▼─────────────────────────┐
│   SQLite    │  │   AI Service + DSPy Validation │
│  (WAL mode) │  │  ┌─────────────────────────┐   │
│             │  │  │  Zod Schema (Signature) │   │
│  items      │  │  └────────┬────────────────┘   │
│  suppliers  │  │           │ validate            │
│  supplier_  │  │  ┌────────▼────────────────┐   │
│  items      │  │  │  Azure OpenAI LLM call  │   │
│             │  │  └────────┬────────────────┘   │
│             │  │           │ assertion fail?     │
│             │  │  ┌────────▼────────────────┐   │
│             │  │  │  Retry with correction  │   │
│             │  │  └────────┬────────────────┘   │
│             │  │           │ still fail?         │
│             │  │  ┌────────▼────────────────┐   │
│             │  │  │  Rule-based fallback    │   │
│             │  │  └─────────────────────────┘   │
└─────────────┘  └────────────────────────────────┘
```

---

## AI Output Validation — DSPy-Inspired Pattern

### Background

[DSPy](https://github.com/stanfordnlp/dspy) is a framework for programming language models declaratively. Instead of hand-tuning prompts, DSPy uses **Signatures** (typed I/O contracts) and **Assertions** (runtime validation) to ensure LLM outputs meet structural and semantic requirements. When an assertion fails, DSPy retries with corrective feedback.

### Implementation (`src/lib/ai-validate.ts`)

We port the core DSPy pattern to TypeScript using Zod schemas:

#### 1. Signatures — Define expected output shapes

```typescript
// Category classification must return a valid enum + substantive tip
export const CategorySignature = z.object({
  category: z.enum(["perishable", "office", "chemical", "equipment"]),
  recycle_suggestion: z.string().min(20),
});

// Text outputs must meet minimum length to avoid empty/truncated responses
export const ReorderReasonSignature = z.string().min(20);
export const BatchSummarySignature  = z.string().min(10);
export const ChatReplySignature     = z.string().min(5);
```

#### 2. Assertion + Retry — Validate and self-correct

```typescript
async function validatedJSONCall<T>(client, model, messages, schema) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const callMessages = [...messages];

    // On retry, append the assertion failure as corrective feedback
    if (attempt > 0 && lastError) {
      callMessages.push({
        role: "user",
        content: `Your previous response failed validation: ${lastError}. Please fix.`,
      });
    }

    const response = await client.chat.completions.create({ ... });
    const parsed = JSON.parse(response.content);

    // Zod validates against the Signature
    const result = schema.parse(parsed);  // throws ZodError on failure
    return { data: result, retries: attempt };
  }
  throw new Error("Validation failed after retries");
}
```

#### 3. Fallback chain

```
LLM call → Zod validate → ✅ return validated data
                         → ❌ retry with correction prompt
                               → ✅ return validated data
                               → ❌ fall back to rule-based logic
```

### Where validation is applied

| AI Function | Signature | What it validates |
|------------|-----------|-------------------|
| `categorizeAndSuggest` | `CategorySignature` | Category is one of 4 valid enums; recycle tip is >= 20 chars |
| `generateReorderReasoning` | `ReorderReasonSignature` | Non-empty, substantive explanation (>= 20 chars) |
| `batchReorderSummary` | `BatchSummarySignature` | Non-empty summary (>= 10 chars) |
| Chat endpoint | `ChatReplySignature` | Non-empty reply (>= 5 chars) |

### Why this matters

Reasoning models like gpt-5-mini spend tokens on internal thinking. This can cause:
- **Empty content**: All tokens consumed by reasoning, none left for output
- **Truncated JSON**: Partial responses that fail `JSON.parse`
- **Invalid categories**: Model returns a category not in our enum

The DSPy validation layer catches all of these and either retries with corrective feedback or falls back gracefully to deterministic logic. No invalid data ever reaches the user.

---

## Key Design Decisions

### 1. Next.js over separate frontend/backend
Single project, shared TypeScript types between API routes and React components. No API contract drift.

### 2. SQLite over Postgres
Zero config, file-based, WAL mode for read concurrency. Perfect for a single-user demo — no Docker, no connection strings.

### 3. Raw SQL over ORM
Only 3 tables. Direct SQL is faster to write and easier to debug at this scope. Avoids ORM abstraction overhead.

### 4. Computed fields at runtime
Expiry status (`expired`/`warning`/`ok`) and stock status (`out`/`low`/`ok`) are calculated per-request in `enrichItem()`, never stored. This avoids stale data without cron jobs.

### 5. AI fallback as independent code path
The rule-based fallback (keyword categorizer, static tips, template reasoning) is not a degraded version of AI output. It's a separate, deterministic, testable code path that produces consistent results.

### 6. Reorder urgency = min(runout, expiry)
An item might have stock but be expiring, or have shelf life but be running out. Using the minimum of both captures both risk vectors.

### 7. Parallel LLM calls for reorder
All supplier reasoning calls fire concurrently via `Promise.all`, cutting response time from O(n * latency) to O(latency).

---

## Future Enhancements

1. **PWA with IndexedDB** — Offline inventory management with background sync
2. **Barcode/QR scanning** — Camera-based item entry using Web APIs
3. **Email/push notifications** — Alert on expiry and low stock events
4. **Historical analytics** — Time-series charts for waste trends and cost tracking
5. **Multi-location support** — Separate inventories per warehouse/branch
6. **DSPy optimization loop** — Use logged assertion failures to auto-tune prompts over time (full DSPy compile step)
