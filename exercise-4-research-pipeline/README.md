# Exercise 4 — Multi-Agent Research Pipeline

Domains reinforced: **1 (Agentic Orchestration)**, **2 (Tool Design & MCP)**, **5 (Reliability)**.

## What this demonstrates

| Concept | Where |
| --- | --- |
| Coordinator delegating to ≥2 subagents | `src/coordinator.ts` |
| Explicit prompt per subagent (no context inheritance) | `webTask` / `docTask` construction |
| Parallel subagent execution | `Promise.all([...])` |
| Sequential mode for latency comparison | `parallel: false` |
| Structured findings with provenance | `Finding` in `src/types.ts` |
| Structured error propagation (timeout/error/empty) | `SubAgentFailure` type |
| Coordinator continues with partial results + coverage gaps | `synthesize()` |
| Contested-finding preservation (both values, both sources) | `contested` array in report |

## Setup

```bash
cd exercise-4-research-pipeline
cp .env.example .env
npm install
npm test       # no API key required; subagents are deterministic stubs
npm start      # real run (stubs still used — they show the mechanics)
```

## Architectural notes

- The coordinator decides *what question* each subagent gets and passes the
  findings it receives into the synthesis step. There is no implicit state
  shared between the subagents.
- `withTimeout()` is the coordinator-side safety net. If a subagent hangs,
  the coordinator records a structured timeout failure and moves on — the
  final report still ships, flagged with a coverage gap.
- Contested findings are kept as a set of positions, each with its own
  source and publication date. The synthesis does not pick a winner — the
  human reader does.
- To upgrade to real subagents, replace `webSearchAgent` / `documentAnalysisAgent`
  with prompt-level calls where the coordinator's LLM emits `Task` tool
  calls whose `allowedTools` is restricted (e.g. `["web_search"]`,
  `["read_file"]`).
