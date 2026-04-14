/**
 * Extraction Schema (Exercise 3).
 *
 * CONCEPT — Structured Output (Domain 4):
 * We define the target shape with Zod, then hand the model the equivalent
 * JSON Schema via an `extract_invoice` tool. The model is instructed to
 * ALWAYS call this tool, so its output is forced through the schema.
 *
 * Key patterns demonstrated here:
 *   - `required` vs `optional` fields (z.optional / nullable).
 *   - An enum with an "other" + `categoryDetail` free-text escape hatch.
 *   - `nullable()` on fields that may legitimately be absent in the
 *     source document — the model MUST return null rather than guess.
 *   - Field-level `confidence` scores in [0,1] to drive human review.
 */
import { z } from "zod";

export const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPriceUsd: z.number().nonnegative(),
});

export const InvoiceCategory = z.enum([
  "software_subscription",
  "hardware",
  "professional_services",
  "travel",
  "other",
]);

export const ExtractedInvoice = z.object({
  // required
  invoiceNumber: z.string(),
  vendorName: z.string(),
  totalUsd: z.number().nonnegative(),
  category: InvoiceCategory,

  // optional / nullable
  issueDate: z.string().nullable().describe("ISO 8601 date, or null if absent."),
  dueDate: z.string().nullable(),
  currency: z.string().default("USD"),
  poNumber: z.string().nullable(),
  categoryDetail: z.string().nullable().describe("Free-text detail; required only when category='other'."),
  lineItems: z.array(LineItem).default([]),

  // per-field confidence (0..1). Keys correspond to the fields above.
  confidence: z.object({
    invoiceNumber: z.number().min(0).max(1),
    vendorName: z.number().min(0).max(1),
    totalUsd: z.number().min(0).max(1),
    category: z.number().min(0).max(1),
    issueDate: z.number().min(0).max(1),
    dueDate: z.number().min(0).max(1),
    poNumber: z.number().min(0).max(1),
  }),
}).superRefine((val, ctx) => {
  if (val.category === "other" && !val.categoryDetail) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["categoryDetail"],
      message: "categoryDetail is required when category='other'",
    });
  }
});

export type ExtractedInvoice = z.infer<typeof ExtractedInvoice>;
