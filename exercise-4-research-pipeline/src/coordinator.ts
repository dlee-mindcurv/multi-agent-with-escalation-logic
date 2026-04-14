/**
 * Coordinator agent.
 *
 * Responsibilities:
 *   1. Delegate to >=2 subagents (web_search + document_analysis).
 *   2. Run them in PARALLEL — measured against sequential for comparison.
 *   3. Propagate STRUCTURED errors: if a subagent times out, the coordinator
 *      still produces a report using partial findings and annotates a
 *      coverage gap.
 *   4. Synthesize — preserving source attribution and flagging contested
 *      claims rather than arbitrarily picking one.
 *
 * In a production SDK deployment, each delegation would be a `Task` tool
 * call emitted by the coordinator's LLM turn. Here we invoke subagent
 * functions directly so the behavior is deterministic and testable.
 */
import { SubAgentResult, SynthesisReport, Finding } from "./types.js";
import { webSearchAgent, documentAnalysisAgent, SubAgentInput } from "./subagents.js";

export interface CoordinatorOptions {
  parallel?: boolean;
  timeoutMs?: number;
  // For tests:
  webInput?: Partial<SubAgentInput>;
  docInput?: Partial<SubAgentInput>;
}

export interface RunResult {
  report: SynthesisReport;
  subResults: SubAgentResult[];
  totalLatencyMs: number;
  parallel: boolean;
}

/** Wrap any promise with a timeout; if it elapses, return a structured timeout. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: () => T): Promise<T> {
  return new Promise(resolve => {
    const t = setTimeout(() => resolve(fallback()), ms);
    p.then(v => { clearTimeout(t); resolve(v); }).catch(() => { clearTimeout(t); resolve(fallback()); });
  });
}

export async function runResearch(question: string, opts: CoordinatorOptions = {}): Promise<RunResult> {
  const parallel = opts.parallel ?? true;
  const timeout = opts.timeoutMs ?? 5000;
  const start = Date.now();

  // Each subagent receives its assigned slice of the question directly — no
  // hidden shared context. (This is the "explicit prompt" pattern.)
  const webTask: SubAgentInput = { query: `Find recent public data about: ${question}`, timeoutMs: timeout, ...opts.webInput };
  const docTask: SubAgentInput = { query: `Summarize internal documents about: ${question}`, timeoutMs: timeout, ...opts.docInput };

  let subResults: SubAgentResult[];
  if (parallel) {
    subResults = await Promise.all([
      withTimeout<SubAgentResult>(webSearchAgent(webTask), timeout + 50, () => ({
        ok: false as const, agentName: "web_search", query: webTask.query,
        failureType: "timeout" as const, errorMessage: `coordinator timeout ${timeout}ms`,
        partialFindings: [], latencyMs: timeout,
      })),
      withTimeout<SubAgentResult>(documentAnalysisAgent(docTask), timeout + 50, () => ({
        ok: false as const, agentName: "document_analysis", query: docTask.query,
        failureType: "timeout" as const, errorMessage: `coordinator timeout ${timeout}ms`,
        partialFindings: [], latencyMs: timeout,
      })),
    ]);
  } else {
    subResults = [];
    subResults.push(await webSearchAgent(webTask));
    subResults.push(await documentAnalysisAgent(docTask));
  }

  const totalLatencyMs = Date.now() - start;
  const report = synthesize(question, subResults);
  return { report, subResults, totalLatencyMs, parallel };
}

/**
 * Synthesis logic. A real deployment would defer this to a synthesis subagent
 * prompted with the findings — this deterministic version lets us test that
 * provenance survives.
 */
export function synthesize(question: string, subs: SubAgentResult[]): SynthesisReport {
  const allFindings: Finding[] = [];
  const coverageGaps: string[] = [];

  for (const r of subs) {
    if (r.ok) {
      allFindings.push(...r.findings);
    } else {
      coverageGaps.push(`${r.agentName} failed (${r.failureType}): ${r.errorMessage}`);
      allFindings.push(...r.partialFindings);
    }
  }

  // Cluster findings by a normalized "topic" — here we approximate using the
  // first 8 words of the claim.
  const buckets = new Map<string, Finding[]>();
  for (const f of allFindings) {
    const key = f.claim.toLowerCase().split(/\W+/).slice(0, 4).join(" ");
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(f);
  }

  const wellEstablished: Finding[] = [];
  const contested: { topic: string; positions: Finding[] }[] = [];
  for (const [key, group] of buckets) {
    // Contested if >=2 findings disagree (we use differing claim text as a
    // proxy; in production use entailment or numeric-range comparison).
    const unique = new Set(group.map(g => g.claim));
    if (group.length >= 2 && unique.size >= 2) {
      contested.push({ topic: key, positions: group });
    } else {
      wellEstablished.push(group[0]);
    }
  }

  // Also flag numeric conflicts directly: simple heuristic for the common
  // "same topic, different stat" case used in the exam exercise.
  const statFindings = allFindings.filter(f => /\d+%/.test(f.claim));
  const stats = statFindings.map(f => ({ f, val: parseFloat(f.claim.match(/(\d+(?:\.\d+)?)%/)?.[1] ?? "0") }));
  const distinct = new Set(stats.map(s => s.val));
  if (stats.length >= 2 && distinct.size >= 2) {
    const already = contested.find(c => c.positions.length === stats.length);
    if (!already) contested.push({ topic: "numeric conflict", positions: statFindings });
  }

  return {
    question,
    wellEstablished,
    contested,
    coverageGaps,
    sources: [...new Set(allFindings.map(f => f.sourceName))],
  };
}
