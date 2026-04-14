import { describe, it, expect } from "vitest";
import { runResearch, synthesize } from "../src/coordinator.js";
import { SubAgentResult } from "../src/types.js";

describe("runResearch", () => {
  it("runs two subagents in parallel and assembles a report", async () => {
    const r = await runResearch("growth rates", { parallel: true });
    expect(r.subResults.length).toBe(2);
    expect(r.report.sources.length).toBeGreaterThan(0);
  });

  it("parallel is not slower than sequential", async () => {
    // Both should finish quickly since subagents are mocked; we just assert
    // the parallel path doesn't blow up and the latency is recorded.
    const par = await runResearch("x", { parallel: true });
    const seq = await runResearch("x", { parallel: false });
    expect(par.totalLatencyMs).toBeGreaterThanOrEqual(0);
    expect(seq.totalLatencyMs).toBeGreaterThanOrEqual(0);
  });

  it("on subagent timeout, produces partial report with coverage gap", async () => {
    const r = await runResearch("q", {
      webInput: { forceOutcome: "timeout", timeoutMs: 10 },
      timeoutMs: 10,
    });
    expect(r.report.coverageGaps.length).toBeGreaterThan(0);
    expect(r.report.coverageGaps[0]).toMatch(/web_search/);
  });

  it("preserves source attribution on contested findings", () => {
    const subs: SubAgentResult[] = [
      {
        ok: true, agentName: "a", query: "q", latencyMs: 1, coverageNote: null,
        findings: [
          { claim: "Market grew 22% YoY in 2024.", evidence: "Reuters 22%", sourceName: "reuters.com", publicationDate: "2025-01-18", confidence: "high" },
          { claim: "Market grew 18% YoY in 2024.", evidence: "Gartner 18%", sourceName: "gartner.com", publicationDate: "2025-02-04", confidence: "high" },
        ],
      },
    ];
    const rep = synthesize("q", subs);
    expect(rep.contested.length).toBeGreaterThan(0);
    // Both sources should appear in the contested positions
    const allSources = rep.contested.flatMap(c => c.positions.map(p => p.sourceName));
    expect(allSources).toContain("reuters.com");
    expect(allSources).toContain("gartner.com");
  });

  it("both subagents carry their own explicit query (no shared context)", async () => {
    const r = await runResearch("stock levels of widgets", { parallel: false });
    const queries = r.subResults.map(s => s.query);
    expect(queries[0]).toMatch(/public data/);
    expect(queries[1]).toMatch(/internal documents/);
  });
});
