import { describe, it, expect, vi } from "vitest";
import { extract, needsHumanReview } from "../src/extractor.js";
import { ExtractedInvoice } from "../src/schema.js";

const goodOutput = {
  invoiceNumber: "INV-1",
  vendorName: "Acme",
  totalUsd: 100,
  category: "software_subscription",
  issueDate: null,
  dueDate: null,
  currency: "USD",
  poNumber: null,
  categoryDetail: null,
  lineItems: [],
  confidence: { invoiceNumber: 0.9, vendorName: 0.9, totalUsd: 0.9, category: 0.9, issueDate: 0.0, dueDate: 0.0, poNumber: 0.0 },
};

function fakeClient(sequence: any[]) {
  let i = 0;
  return {
    messages: {
      create: vi.fn(async () => {
        const r = sequence[i++];
        if (!r) throw new Error("out of responses");
        return r;
      }),
    },
  } as any;
}

const toolUseResp = (input: any, id = "t1") => ({
  stop_reason: "tool_use",
  content: [{ type: "tool_use", id, name: "extract_invoice", input }],
});

describe("extractor", () => {
  it("returns data on first-try valid output", async () => {
    const client = fakeClient([toolUseResp(goodOutput)]);
    const res = await extract("doc", { client });
    expect(res.ok).toBe(true);
    expect(res.attempts).toBe(1);
    expect(res.data!.vendorName).toBe("Acme");
  });

  it("retries on validation failure, succeeds on second try", async () => {
    const bad = { ...goodOutput, totalUsd: -1 }; // violates nonnegative
    const client = fakeClient([toolUseResp(bad, "t1"), toolUseResp(goodOutput, "t2")]);
    const res = await extract("doc", { client, maxRetries: 2 });
    expect(res.ok).toBe(true);
    expect(res.attempts).toBe(2);
  });

  it("exhausts retries and surfaces format_retry_exhausted", async () => {
    const bad = { ...goodOutput, totalUsd: -1 };
    const client = fakeClient([toolUseResp(bad, "a"), toolUseResp(bad, "b"), toolUseResp(bad, "c")]);
    const res = await extract("doc", { client, maxRetries: 2 });
    expect(res.ok).toBe(false);
    expect(res.error!.kind).toBe("format_retry_exhausted");
  });

  it("enforces category=other requires categoryDetail", () => {
    const bad = { ...goodOutput, category: "other", categoryDetail: null };
    const parsed = ExtractedInvoice.safeParse(bad);
    expect(parsed.success).toBe(false);
  });

  it("accepts null for fields absent from source", () => {
    const parsed = ExtractedInvoice.safeParse({ ...goodOutput, issueDate: null, dueDate: null });
    expect(parsed.success).toBe(true);
  });
});

describe("needsHumanReview", () => {
  it("flags low-confidence fields", () => {
    const ex = { ...goodOutput, confidence: { ...goodOutput.confidence, vendorName: 0.3 } } as any;
    const r = needsHumanReview(ex);
    expect(r.review).toBe(true);
    expect(r.lowFields).toContain("vendorName");
  });
});
