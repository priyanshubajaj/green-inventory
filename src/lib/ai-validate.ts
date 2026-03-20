/**
 * DSPy-inspired output validation for LLM responses.
 *
 * DSPy (Declarative Self-improving Language Programs) enforces structured
 * contracts on LLM outputs via Signatures and Assertions. This module
 * ports that pattern to TypeScript using Zod schemas:
 *
 *  1. Signature  — a Zod schema defining the expected output shape
 *  2. Assertion  — validate the parsed output; on failure, build a
 *                  corrective prompt and retry (up to MAX_RETRIES)
 *  3. Fallback   — if all retries fail, return the rule-based result
 */

import { z } from "zod";
import OpenAI from "openai";

const MAX_RETRIES = 1;

// ── Signatures (Zod schemas) ────────────────────────────────────────

export const CategorySignature = z.object({
  category: z.enum(["perishable", "office", "chemical", "equipment"]),
  recycle_suggestion: z
    .string()
    .min(20, "Recycle suggestion must be at least 20 characters"),
});

export const ReorderReasonSignature = z
  .string()
  .min(20, "Reorder reasoning must be at least 20 characters");

export const BatchSummarySignature = z
  .string()
  .min(10, "Batch summary must be at least 10 characters");

export const ChatReplySignature = z
  .string()
  .min(5, "Chat reply must be at least 5 characters");

// ── Core: validated LLM call with assertion + retry ─────────────────

export type LLMMessage = { role: "system" | "user" | "assistant"; content: string };

/**
 * Call the LLM, parse + validate the response against a Zod schema.
 * If validation fails, retry with a corrective assertion prompt.
 * Returns { data, validated } on success, or throws on exhausted retries.
 */
export async function validatedJSONCall<T>(
  client: OpenAI,
  model: string,
  messages: LLMMessage[],
  schema: z.ZodType<T>,
): Promise<{ data: T; retries: number }> {
  let lastError = "";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const callMessages = [...messages];

    // On retry, append the assertion failure as corrective feedback
    if (attempt > 0 && lastError) {
      callMessages.push({
        role: "user",
        content: `Your previous response failed validation: ${lastError}. Please fix and respond again with valid JSON.`,
      });
    }

    const response = await client.chat.completions.create({
      model,
      messages: callMessages,
      max_completion_tokens: 1024,
      response_format: { type: "json_object" },
    });

    const raw = response.choices[0].message.content || "";
    try {
      const parsed = JSON.parse(raw);
      const result = schema.parse(parsed);
      return { data: result, retries: attempt };
    } catch (e) {
      lastError = e instanceof z.ZodError
        ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
        : String(e);
    }
  }

  throw new Error(`Validation failed after ${MAX_RETRIES + 1} attempts: ${lastError}`);
}

/**
 * Call the LLM for a plain text response, validate against a string schema.
 * Retries with corrective prompt on assertion failure.
 */
export async function validatedTextCall(
  client: OpenAI,
  model: string,
  messages: LLMMessage[],
  schema: z.ZodType<string> = ReorderReasonSignature,
): Promise<{ data: string; retries: number }> {
  let lastError = "";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const callMessages = [...messages];

    if (attempt > 0 && lastError) {
      callMessages.push({
        role: "user",
        content: `Your previous response failed validation: ${lastError}. Please provide a more complete response.`,
      });
    }

    const response = await client.chat.completions.create({
      model,
      messages: callMessages,
      max_completion_tokens: 1024,
    });

    const text = response.choices[0].message.content?.trim() || "";
    try {
      const result = schema.parse(text);
      return { data: result, retries: attempt };
    } catch (e) {
      lastError = e instanceof z.ZodError
        ? e.issues.map((i) => i.message).join("; ")
        : String(e);
    }
  }

  throw new Error(`Validation failed after ${MAX_RETRIES + 1} attempts: ${lastError}`);
}
