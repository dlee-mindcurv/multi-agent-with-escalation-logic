/**
 * Sub-agents: web_search and document_analysis.
 *
 * Each sub-agent is implemented as a pure async function that receives ONLY
 * the information the coordinator explicitly passes to it — no implicit
 * context inheritance. This mirrors how an SDK-orchestrated subagent works
 * (the coordinator emits a Task tool call with an explicit prompt).
 *
 * In a real deployment these would be separate LLM calls with allowedTools
 * of just {web_search} or {read_file}. Here we simulate the mechanics so
 * the test suite is deterministic and no API key is required for CI.
 */
import { Finding, SubAgentResult } from "./types.js";

export interface SubAgentInput {
  query: string;
  timeoutMs?: number;
  // Injection for tests:
  forceOutcome?: "timeout" | "error" | "ok" | "empty";
  findings?: Finding[];
}

export async function webSearchAgent(input: SubAgentInput): Promise<SubAgentResult> {
  return runSubAgent("web_search", input, async () => [
    {
      claim: "Market grew 22% YoY in 2024.",
      evidence: "Reuters reported 22% YoY growth citing Q4 data.",
      sourceName: "https://example.com/reuters-market-2024",
      publicationDate: "2025-01-18",
      confidence: "high",
    },
    {
      claim: "Market grew 18% YoY in 2024.",
      evidence: "Gartner analysis puts growth at 18%, excluding open-source.",
      sourceName: "https://example.com/gartner-market-2024",
      publicationDate: "2025-02-04",
      confidence: "high",
    },
  ]);
}

export async function documentAnalysisAgent(input: SubAgentInput): Promise<SubAgentResult> {
  return runSubAgent("document_analysis", input, async () => [
    {
      claim: "Internal Q4 report shows 19% growth.",
      evidence: "Section 3.2 of internal deck quotes 19%.",
      sourceName: "Q4-internal-deck.pdf",
      publicationDate: "2025-01-30",
      confidence: "medium",
    },
  ]);
}

async function runSubAgent(
  name: string,
  input: SubAgentInput,
  realWork: () => Promise<Finding[]>,
): Promise<SubAgentResult> {
  const start = Date.now();
  try {
    // Test hooks
    if (input.forceOutcome === "timeout") {
      await new Promise(r => setTimeout(r, (input.timeoutMs ?? 50) + 10));
      return {
        ok: false, agentName: name, query: input.query,
        failureType: "timeout",
        errorMessage: `Subagent exceeded ${input.timeoutMs ?? 50}ms`,
        partialFindings: input.findings ?? [],
        latencyMs: Date.now() - start,
      };
    }
    if (input.forceOutcome === "error") {
      return {
        ok: false, agentName: name, query: input.query,
        failureType: "error",
        errorMessage: "Simulated upstream failure",
        partialFindings: input.findings ?? [],
        latencyMs: Date.now() - start,
      };
    }
    if (input.forceOutcome === "empty") {
      return {
        ok: false, agentName: name, query: input.query,
        failureType: "empty_result",
        errorMessage: "No relevant results found",
        partialFindings: [],
        latencyMs: Date.now() - start,
      };
    }

    const findings = input.findings ?? await realWork();
    return {
      ok: true, agentName: name, query: input.query,
      findings, coverageNote: null, latencyMs: Date.now() - start,
    };
  } catch (e: any) {
    return {
      ok: false, agentName: name, query: input.query,
      failureType: "error", errorMessage: e?.message ?? String(e),
      partialFindings: [], latencyMs: Date.now() - start,
    };
  }
}
