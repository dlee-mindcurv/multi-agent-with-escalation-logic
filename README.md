# Claude Certified Architect — Foundations: Exercises 1–4

Working Node.js (`@anthropic-ai/sdk`) reference implementations for the four
foundations-level practice exercises. Each exercise lives in its own folder
and runs independently.

```
.
├── exercise-1-multitool-agent/        # Tool use + escalation hook + structured errors
├── exercise-2-claude-code-config/     # CLAUDE.md, rules, skills, .mcp.json reference
├── exercise-3-extraction-pipeline/    # Schema, validation-retry, batches, confidence
└── exercise-4-research-pipeline/      # Coordinator + parallel subagents + provenance
```

## Test status

| Exercise | Tests | Result |
| --- | --- | --- |
| 1 — Multi-tool agent | 8 | ✅ passing |
| 2 — Claude Code config | n/a (config, not an app) | — |
| 3 — Extraction pipeline | 9 | ✅ passing |
| 4 — Research pipeline | 5 | ✅ passing |
| **Total** | **22** | **✅** |

All tests use mocked Anthropic SDK clients, so `npm test` in any exercise
folder runs offline with no API key required.

## Per-exercise setup

Each folder is a standalone npm project:

```bash
cd exercise-1-multitool-agent     # or 3, 4
cp .env.example .env              # put your ANTHROPIC_KEY in here
npm install
npm test                          # offline, mocked
npm start                         # live run (uses the real API)
```

Exercise 2 is a configuration layout; see its `WALKTHROUGH.md`.

## Shared conventions

- **Node >= 20** (ESM, `"type": "module"`).
- **Strict TypeScript**, compiled via `tsx` for `start` and `tsc --noEmit` for CI.
- **`zod`** defines every input schema. JSON Schemas handed to Claude are
  generated via `zod-to-json-schema` — one source of truth.
- **`.env`** holds `ANTHROPIC_KEY` (loaded with `dotenv/config`).
- **`vitest`** for all tests. No network calls in tests.
- Model: **`claude-sonnet-4-6`** across all exercises. Change in the options
  object passed to each entry function if you want a different model.

## Concept-to-file map

| Exam concept | Exercise | File(s) |
| --- | --- | --- |
| Agentic loop, `stop_reason` handling | 1 | `exercise-1-multitool-agent/src/agent.ts` |
| Tool descriptions disambiguating similar tools | 1 | `exercise-1-multitool-agent/src/tools.ts` |
| Structured tool errors (`errorCategory`, `isRetryable`) | 1 | `exercise-1-multitool-agent/src/tools.ts` |
| Programmatic policy hook / escalation | 1 | `policyHook()` in `agent.ts` |
| `CLAUDE.md` project memory | 2 | `exercise-2-claude-code-config/CLAUDE.md` |
| Path-glob rules in `.claude/rules/` | 2 | `.claude/rules/api-conventions.md`, `testing.md` |
| Forked-context, allowed-tools-limited skill | 2 | `.claude/skills/release-notes/SKILL.md` |
| `.mcp.json` with env-var expansion | 2 | `.mcp.json` |
| Personal `~/.claude.json` servers | 2 | `personal-mcp-example.json` |
| Plan mode vs direct execution trade-offs | 2 | `WALKTHROUGH.md` |
| JSON schema: required / optional / nullable / enum-with-other | 3 | `exercise-3-extraction-pipeline/src/schema.ts` |
| Forced tool call for structured output | 3 | `extractor.ts` (`tool_choice`) |
| Validation-retry loop with error feedback | 3 | `extract()` in `extractor.ts` |
| Few-shot example examples (structural variety) | 3 | `FEW_SHOTS` in `extractor.ts` |
| Message Batches API + resubmit-by-`custom_id` | 3 | `src/batch.ts` |
| Chunking oversized docs on retry | 3 | `chunkDocument()` |
| Field-level confidence + human review routing | 3 | `needsHumanReview()` |
| Coordinator delegating to ≥2 subagents | 4 | `src/coordinator.ts` |
| Parallel subagent execution (`Promise.all`) | 4 | `runResearch()` |
| Findings with provenance (claim/evidence/source/date) | 4 | `src/types.ts` |
| Structured error propagation (timeout/error/empty) | 4 | `SubAgentFailure` type, `withTimeout()` |
| Contested-findings preservation in synthesis | 4 | `synthesize()` |

## Running everything

```bash
# from the repo root
for d in exercise-1-multitool-agent exercise-3-extraction-pipeline exercise-4-research-pipeline; do
  (cd "$d" && npm install && npm test) || exit 1
done
```

## Notes on scope

- Frontend UIs are intentionally omitted — each agent exports a clean
  function API that a Next.js route handler could call in one line
  (`import { runAgent } from "./src/agent.js"`). The chosen scope was
  backend-focused so the agent patterns remain the star of the show.
- Exercise 2 is configuration, not code: it contains no `package.json`
  or tests because nothing runs.
- Model name `claude-sonnet-4-6` is what the latest SDK exposes as of this
  build; if you need Opus or Haiku just change the `model` option.
