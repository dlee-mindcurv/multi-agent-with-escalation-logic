# Exercise 2 — Configuring Claude Code for a Team Workflow

This project is **not** runnable as an SDK app; it is a reference layout
showing how a team configures Claude Code itself. Drop this structure
into any repo as a starting point.

## Layout

```
exercise-2-claude-code-config/
├── CLAUDE.md                         # project-level conventions (universal)
├── .claude/
│   ├── rules/
│   │   ├── api-conventions.md        # path-glob: src/api/**/*
│   │   └── testing.md                # path-glob: **/*.test.ts
│   └── skills/
│       └── release-notes/
│           └── SKILL.md              # context: fork, allowed-tools limited
├── .mcp.json                         # project MCP servers (env-var expansion)
├── personal-mcp-example.json         # shows ~/.claude.json content (NOT committed)
├── src/api/users.ts                  # sample file for rule-load demo
└── .gitignore
```

## How to verify each piece

### 1. `CLAUDE.md` loads for every teammate

- Commit `CLAUDE.md` to the repo root.
- Open the repo in Claude Code on any team machine.
- Ask: *"What testing framework do we use?"* — answer should cite `vitest`
  from `CLAUDE.md`.
- Because it's in the repo, every developer sees identical guidance.

### 2. Path-specific rules load only when relevant

- Edit `src/api/users.ts` in Claude Code → the `api-conventions` rule loads
  automatically (the glob `src/api/**/*` matches).
- Edit a test file (`tests/foo.test.ts`) → the `testing` rule loads.
- Edit a README in the repo root → neither rule loads.
- This keeps the context window lean; you don't pay tokens for rules that
  don't apply.

### 3. Project skill runs forked (no context pollution)

- The `release-notes` skill declares `context: fork` — Claude Code runs it
  in a fresh subprocess. Nothing the skill reads (git log output, etc.)
  enters the main conversation.
- `allowed-tools: [Bash, Read, Write]` means the skill cannot call the web,
  install packages, or touch unlisted tools. Least-privilege.
- Invoke by asking: *"Generate release notes between v1.2.0 and HEAD."*

### 4. MCP servers — project + personal, merged at startup

- `.mcp.json` is committed. `${WORKSPACE_ID}`, `${KB_API_KEY}`, and
  `${DATABASE_URL_READONLY}` are expanded from the developer's environment
  (or `.env`). `${KB_BASE_URL:-https://…}` shows the default-fallback form.
- Each developer may ALSO add experimental servers in `~/.claude.json` (see
  `personal-mcp-example.json`). At session start the two are merged — both
  sets of tools are available simultaneously.
- Verify with `/mcp` inside Claude Code; all servers should be listed.

### 5. When plan mode helps (and when it doesn't)

Test the same three tasks with and without plan mode (toggle with **Shift+Tab** → "Plan"):

| Task | Direct execution | Plan mode |
| --- | --- | --- |
| Single-file bug fix ("remove off-by-one in `paginate()`") | Fast, no value lost. | Over-engineered. Skip. |
| Multi-file library migration (e.g., axios → fetch across 12 files) | Risky — easy to miss a call site or break types mid-way. | High value: you see the whole plan before any file is touched. |
| New feature with >1 valid design (e.g., add rate limiting: middleware vs per-route) | Claude may commit to one approach and spend tokens implementing it. | Very high value: choose the approach first, implement second. |

Rule of thumb: **plan mode pays off when a mistake costs more than the extra
latency of planning.**

## Documentation references

- CLAUDE.md → https://docs.claude.com/en/docs/claude-code/memory
- Rules & path globs → https://docs.claude.com/en/docs/claude-code/settings
- Skills → https://docs.claude.com/en/docs/claude-code/skills
- MCP config → https://docs.claude.com/en/docs/claude-code/mcp
- Plan mode → https://docs.claude.com/en/docs/claude-code/plan-mode
