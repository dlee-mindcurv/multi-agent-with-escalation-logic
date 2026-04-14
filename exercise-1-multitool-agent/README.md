# Exercise 1 — Multi-Tool Agent with Escalation Logic

Domains reinforced: **1 (Agentic Orchestration)**, **2 (Tool Design & MCP)**, **5 (Context & Reliability)**.

## What this demonstrates

| Concept | Where |
| --- | --- |
| Zod-defined strict tool inputs | `src/tools.ts` (all `*Input` schemas) |
| Tool description disambiguation (2 similar search tools) | `searchKnowledgeBase` vs `searchProductCatalog` |
| Agentic loop inspecting `stop_reason` | `src/agent.ts` → `runAgent` |
| Structured tool errors (`errorCategory`, `isRetryable`) | `ToolError` in `src/tools.ts` |
| Programmatic hook blocking business-rule violations | `policyHook()` in `src/agent.ts` |
| Transient-error retry | `runToolWithRetry()` |
| Multi-concern decomposition | multiple `tool_use` blocks in one turn; tests cover this |

## Setup

```bash
cd exercise-1-multitool-agent
cp .env.example .env          # add your ANTHROPIC_KEY
npm install
npm test                      # runs mocked agent-loop tests (no network)
npm start                     # runs a real demo against the API
npm start -- "refund $2000 on ORD-9999 and what's your shipping window?"
```

## The escalation flow

1. User asks for a $750 refund.
2. Model emits `tool_use` → `processRefund(amount: 750)`.
3. `policyHook` sees `amount > threshold (500)` and short-circuits.
4. Handler is **not** called; a structured `business` error is returned.
5. Model reads the error and, per the system prompt, opens a ticket instead.

## Notes

- Uses `@anthropic-ai/sdk` with model `claude-sonnet-4-6`.
- Tests mock the client — `npm test` requires no API key.
- `npm start` requires a real `ANTHROPIC_KEY` in `.env`.
