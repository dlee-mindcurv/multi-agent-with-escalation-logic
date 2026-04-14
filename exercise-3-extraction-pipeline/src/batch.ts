/**
 * Batch processing strategy using the Message Batches API.
 *
 * CONCEPT — Domain 5 (Reliability):
 * - Submit many documents in one batch keyed by `custom_id`.
 * - Poll for completion.
 * - Partition results into {succeeded, failed_by_id}.
 * - Resubmit failures (e.g. chunked for oversized documents) in a second batch.
 * - Compute throughput vs SLA.
 *
 * This module uses Anthropic's `(client as any).beta.messages.batches` API. It is designed
 * so that `createBatchClient` may be overridden in tests.
 */
import Anthropic from "@anthropic-ai/sdk";
import { ExtractedInvoice } from "./schema.js";
import { zodToJsonSchema } from "zod-to-json-schema";

export interface BatchJob {
  custom_id: string;
  document: string;
}

export interface BatchProcessReport {
  submittedAt: number;
  completedAt: number;
  totalDocuments: number;
  succeeded: number;
  failed: number;
  durationMs: number;
  throughputPerSec: number;
  withinSla: boolean;
  failedCustomIds: string[];
}

const toolSchema = zodToJsonSchema(ExtractedInvoice as any) as any;

const buildRequest = (job: BatchJob): any => ({
  custom_id: job.custom_id,
  params: {
    model: "claude-sonnet-4-6",
    max_tokens: 1500,
    system: "Extract invoice data. Always call tool 'extract_invoice'. Use null for missing fields.",
    tools: [{ name: "extract_invoice", description: "Structured invoice output.", input_schema: toolSchema }],
    tool_choice: { type: "tool", name: "extract_invoice" },
    messages: [{ role: "user", content: `<document>\n${job.document}\n</document>` }],
  },
});

/** Chunk an oversized document into smaller ones. Placeholder strategy. */
export function chunkDocument(doc: string, maxChars = 4000): string[] {
  if (doc.length <= maxChars) return [doc];
  const parts: string[] = [];
  for (let i = 0; i < doc.length; i += maxChars) parts.push(doc.slice(i, i + maxChars));
  return parts;
}

export async function runBatchWithResubmit(
  jobs: BatchJob[],
  opts: { client?: Anthropic; slaMs?: number; pollIntervalMs?: number } = {},
): Promise<BatchProcessReport> {
  const client = opts.client ?? new Anthropic({ apiKey: process.env.ANTHROPIC_KEY });
  const slaMs = opts.slaMs ?? 1000 * 60 * 60; // 1 hour default SLA
  const pollMs = opts.pollIntervalMs ?? 2000;
  const start = Date.now();

  const batch = await (client as any).beta.messages.batches.create({ requests: jobs.map(buildRequest) as any });

  // Poll
  let current = batch;
  while (current.processing_status !== "ended") {
    await new Promise(r => setTimeout(r, pollMs));
    current = await (client as any).beta.messages.batches.retrieve(batch.id);
  }

  // Collect results
  const succeeded = new Set<string>();
  const failed: string[] = [];
  for await (const entry of await (client as any).beta.messages.batches.results(batch.id)) {
    if (entry.result.type === "succeeded") succeeded.add(entry.custom_id);
    else failed.push(entry.custom_id);
  }

  // Resubmit failures with chunking (fire-and-forget retry demo)
  if (failed.length) {
    const retryJobs = jobs
      .filter(j => failed.includes(j.custom_id))
      .flatMap(j => chunkDocument(j.document).map((part, i) => ({ custom_id: `${j.custom_id}__chunk${i}`, document: part })));
    if (retryJobs.length) {
      await (client as any).beta.messages.batches.create({ requests: retryJobs.map(buildRequest) as any });
    }
  }

  const completedAt = Date.now();
  const durationMs = completedAt - start;
  return {
    submittedAt: start,
    completedAt,
    totalDocuments: jobs.length,
    succeeded: succeeded.size,
    failed: failed.length,
    durationMs,
    throughputPerSec: (succeeded.size / durationMs) * 1000,
    withinSla: durationMs <= slaMs,
    failedCustomIds: failed,
  };
}
