# Exercise 3 — Structured Data Extraction Pipeline

Domains reinforced: **4 (Prompt Engineering & Structured Output)**, **5 (Context & Reliability)**.

## What this demonstrates

| Concept | Where |
| --- | --- |
| JSON schema with required + optional + nullable fields | `src/schema.ts` |
| Enum with `"other"` + `categoryDetail` detail-string escape | `InvoiceCategory` + `.superRefine` |
| Forced tool call for structured output (`tool_choice`) | `src/extractor.ts` |
| Validation-retry loop with error feedback injected | `src/extractor.ts` → `extract()` |
| Few-shot examples (narrative vs structured formats) | `FEW_SHOTS` in `extractor.ts` |
| Batch processing w/ per-`custom_id` failure routing | `src/batch.ts` → `runBatchWithResubmit` |
| Chunking oversized documents before resubmit | `chunkDocument()` |
| Throughput and SLA computation | returned in `BatchProcessReport` |
| Field-level confidence + human-review routing | `needsHumanReview()` |

## Setup

```bash
cd exercise-3-extraction-pipeline
cp .env.example .env
npm install
npm test          # all tests use mocked clients (no API key required)
npm start         # runs a real extraction against the Anthropic API
```

## Key design notes

- **Why force the tool call?** Using `tool_choice: { type: "tool", name: "extract_invoice" }`
  guarantees the model emits JSON through our schema. No prose fallback, no parsing regex.
- **Error partitioning.** Validation errors split cleanly into:
  - *Format mismatches* (e.g. wrong enum value, negative total) → retryable via feedback loop.
  - *Information absent from source* → never retryable; model should return `null` +
    low confidence rather than fabricating.
- **Confidence-driven review.** Any field whose confidence < 0.7 triggers a human-review
  route. Measure accuracy per document type and per field to tune the threshold.
