---
name: release-notes
description: Generate polished release notes from git log between two refs. Runs in a forked context so it does not pollute the main conversation.
context: fork
allowed-tools: [Bash, Read, Write]
---

# Release Notes Skill

Use this skill when the user asks to write release notes, a changelog entry,
or a summary of "what changed since <tag>".

## Inputs
- `fromRef`: a git ref (tag/commit) — the previous release.
- `toRef` (optional, defaults to `HEAD`): the new release.

## Procedure
1. Run `git log --pretty=format:'%h %s (%an)' <fromRef>..<toRef>`.
2. Group commits by Conventional Commit prefix (feat/fix/chore/docs).
3. Omit `chore:` and `docs:` commits from the user-facing section.
4. For each `feat:` and `fix:`, write ONE bullet in plain English (no commit hash).
5. Append a "Contributors" list of unique `%an` values.
6. Write to `RELEASE_NOTES.md` (create or append under today's date heading).

## Style
- No emoji. No marketing fluff. Past tense ("added", "fixed").
- Max 80 chars per bullet.
