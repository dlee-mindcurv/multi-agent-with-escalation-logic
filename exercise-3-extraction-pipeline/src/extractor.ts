/**
 * Extractor with validation-retry loop.
 *
 * Flow:
 *   1. Ask the model to call tool `extract_invoice` with the JSON matching our schema.
 *   2. Parse through Zod.
 *   3. On validation failure, send a FOLLOW-UP request containing:
 *        - the original document
 *        - the failed JSON
 *        - the specific Zod error
 *      Ask the model to fix it.
 *   4. After N retries, surface a structured error — some mistakes are
 *      "format" (fixable) and some are "information absent" (not fixable).
 *
 * Few-shot examples ground the model on structural variety.
 */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { ExtractedInvoice } from "./schema.js";

const toolDef = {
  name: "extract_invoice",
  description:
    "Emit the structured invoice extraction. If a field is absent from the source " +
    "document, return null — do NOT fabricate values. Include a confidence score in " +
    "[0,1] for each field based on how clearly it is stated in the source.",
  input_schema: zodToJsonSchema(ExtractedInvoice as any) as any,
};

const SYSTEM = `You extract invoice data from plaintext documents.

Rules:
- Always call the tool "extract_invoice" exactly once; never produce prose only.
- If a field is NOT in the source, return null for that field (and a low confidence).
- Never fabricate invoice numbers, dates, totals, or vendor names.
- For category, pick the closest enum value; only use "other" when nothing fits,
  and when you do, populate categoryDetail.`;

// Few-shot examples (compressed) — demonstrate different source formats.
const FEW_SHOTS: Array<{ doc: string; output: unknown }> = [
  {
    doc: "INVOICE 44812\nAcme Cloud, Inc.\nIssued: 2025-03-02  Due: 2025-04-01\n1× Cloud Plan Pro  $99.00\nTotal: $99.00",
    output: {
      invoiceNumber: "44812",
      vendorName: "Acme Cloud, Inc.",
      totalUsd: 99.0,
      category: "software_subscription",
      issueDate: "2025-03-02",
      dueDate: "2025-04-01",
      currency: "USD",
      poNumber: null,
      categoryDetail: null,
      lineItems: [{ description: "Cloud Plan Pro", quantity: 1, unitPriceUsd: 99.0 }],
      confidence: { invoiceNumber: 0.99, vendorName: 0.99, totalUsd: 0.99, category: 0.9, issueDate: 0.99, dueDate: 0.99, poNumber: 0.0 },
    },
  },
  {
    doc: "Bill from Jane Consulting\nService rendered in April.\nPlease remit $2,400.",
    output: {
      invoiceNumber: "UNKNOWN",
      vendorName: "Jane Consulting",
      totalUsd: 2400,
      category: "professional_services",
      issueDate: null,
      dueDate: null,
      currency: "USD",
      poNumber: null,
      categoryDetail: null,
      lineItems: [],
      confidence: { invoiceNumber: 0.1, vendorName: 0.9, totalUsd: 0.9, category: 0.8, issueDate: 0.0, dueDate: 0.0, poNumber: 0.0 },
    },
  },
];

function buildMessages(document: string): Anthropic.MessageParam[] {
  const shots: Anthropic.MessageParam[] = [];
  for (const ex of FEW_SHOTS) {
    shots.push({ role: "user", content: `<document>\n${ex.doc}\n</document>` });
    shots.push({
      role: "assistant",
      content: [
        { type: "tool_use", id: "ex_" + Math.random().toString(36).slice(2, 8), name: "extract_invoice", input: ex.output as any },
      ],
    });
    shots.push({
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "ex_", content: "ok" } as any,
      ],
    });
  }
  shots.push({ role: "user", content: `<document>\n${document}\n</document>` });
  return shots;
}

export interface ExtractOptions {
  client?: Anthropic;
  model?: string;
  maxRetries?: number;
}

export interface ExtractResult {
  ok: boolean;
  data?: ExtractedInvoice;
  error?: { kind: "format_retry_exhausted" | "information_absent" | "no_tool_call"; detail: string };
  attempts: number;
}

export async function extract(document: string, opts: ExtractOptions = {}): Promise<ExtractResult> {
  const client =
    opts.client ??
    new Anthropic({ apiKey: process.env.ANTHROPIC_KEY ?? process.env.ANTHROPIC_API_KEY });
  const model = opts.model ?? "claude-sonnet-4-6";
  const maxRetries = opts.maxRetries ?? 2;

  let messages = buildMessages(document);
  let attempts = 0;
  let lastError: z.ZodError | null = null;
  let lastRawOutput: unknown = null;

  while (attempts <= maxRetries) {
    attempts++;
    const resp = await client.messages.create({
      model,
      max_tokens: 1500,
      system: SYSTEM,
      tools: [toolDef as any],
      tool_choice: { type: "tool", name: "extract_invoice" } as any,
      messages,
    });

    const toolUse = resp.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (!toolUse) {
      return { ok: false, error: { kind: "no_tool_call", detail: "Model did not invoke the extraction tool." }, attempts };
    }

    lastRawOutput = toolUse.input;
    const parsed = ExtractedInvoice.safeParse(toolUse.input);
    if (parsed.success) {
      return { ok: true, data: parsed.data, attempts };
    }

    lastError = parsed.error;
    // Build a correction message and loop.
    messages = [
      ...messages,
      { role: "assistant", content: resp.content },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: toolUse.id,
            is_error: true,
            content: JSON.stringify({
              validationError: parsed.error.issues.map(i => ({ path: i.path.join("."), message: i.message })),
              hint: "Re-emit extract_invoice with corrections. Return null for fields missing from the source.",
            }),
          },
        ],
      },
    ];
  }

  return {
    ok: false,
    error: {
      kind: "format_retry_exhausted",
      detail: `After ${attempts} attempts: ${lastError?.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("; ")}. Last raw=${JSON.stringify(lastRawOutput).slice(0, 300)}`,
    },
    attempts,
  };
}

/** Route low-confidence extractions to a human review queue. */
export function needsHumanReview(
  ex: ExtractedInvoice,
  minFieldConfidence = 0.7,
): { review: boolean; lowFields: string[] } {
  const low = Object.entries(ex.confidence)
    .filter(([, v]) => (v as number) < minFieldConfidence)
    .map(([k]) => k);
  return { review: low.length > 0, lowFields: low };
}
