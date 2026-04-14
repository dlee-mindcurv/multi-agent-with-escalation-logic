import { describe, it, expect, vi } from "vitest";
import { runBatchWithResubmit, chunkDocument } from "../src/batch.js";

describe("chunkDocument", () => {
  it("returns original when under limit", () => {
    expect(chunkDocument("short", 100)).toEqual(["short"]);
  });
  it("splits over-size docs", () => {
    const doc = "x".repeat(9500);
    const parts = chunkDocument(doc, 4000);
    expect(parts.length).toBe(3);
    expect(parts.join("")).toBe(doc);
  });
});

describe("runBatchWithResubmit", () => {
  it("routes failures for resubmission and reports stats", async () => {
    const createdBatches: any[] = [];
    const batches = {
      create: vi.fn(async ({ requests }: any) => {
        const b = { id: `b${createdBatches.length + 1}`, processing_status: "ended" };
        createdBatches.push({ id: b.id, requestCount: requests.length });
        return b;
      }),
      retrieve: vi.fn(async (id: string) => ({ id, processing_status: "ended" })),
      results: vi.fn(async (_id: string) => {
        // First batch: 2 succeed, 1 fails.
        return [
          { custom_id: "d1", result: { type: "succeeded" } },
          { custom_id: "d2", result: { type: "succeeded" } },
          { custom_id: "d3", result: { type: "errored" } },
        ][Symbol.iterator]();
      }),
    };
    const mockClient: any = { beta: { messages: { batches } } };

    const report = await runBatchWithResubmit(
      [
        { custom_id: "d1", document: "a" },
        { custom_id: "d2", document: "b" },
        { custom_id: "d3", document: "c".repeat(10000) },
      ],
      { client: mockClient as any, pollIntervalMs: 1 },
    );

    expect(report.totalDocuments).toBe(3);
    expect(report.succeeded).toBe(2);
    expect(report.failed).toBe(1);
    expect(report.failedCustomIds).toEqual(["d3"]);
    expect(createdBatches.length).toBe(2); // primary + resubmit
    // Resubmit should have chunked d3 into 3 parts
    expect(createdBatches[1].requestCount).toBe(3);
  });
});
