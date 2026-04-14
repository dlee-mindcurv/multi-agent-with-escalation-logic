# Project Conventions (universal — applies to all team members)

This file is read at every Claude Code session start. It represents the
project-wide rules that never change per file type.

## Language & tooling
- TypeScript strict mode; no `any` unless commented with a justification.
- Node.js >= 20 LTS. Package manager: `npm`.
- Formatting: Prettier (2-space indent, single quotes, semicolons).
- Lint: ESLint (`npm run lint`).

## Testing
- Framework: `vitest`. Every new module must ship with tests.
- Test files live next to source as `*.test.ts` OR under `tests/`.
- Minimum coverage: 80% lines. Coverage is enforced in CI.

## Commit & PR hygiene
- Conventional Commits (`feat:`, `fix:`, `chore:`…).
- One logical change per PR. Include a short "why" in the description.
- Never commit secrets. Secrets go in `.env` (gitignored) and are referenced
  via `process.env.*`.

## Architectural guardrails
- API keys and credentials come from environment variables only.
- No network calls in unit tests — mock the SDK client.
- Prefer pure functions; isolate side effects at the edges.
