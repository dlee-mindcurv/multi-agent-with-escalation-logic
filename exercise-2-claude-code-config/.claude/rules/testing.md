---
description: Conventions for test files (vitest).
paths: ["**/*.test.ts", "**/*.test.tsx", "tests/**/*"]
---

# Test-file conventions

These rules ONLY load when Claude is editing test files.

- Group related assertions with `describe` blocks named after the unit under test.
- Each `it("…")` should test ONE behavior. If you need "and" in the name, split it.
- No real network calls. Mock SDKs with `vi.fn()` / `vi.spyOn()`.
- Prefer `expect(x).toEqual(y)` for deep equality; `toBe` only for primitives.
- Any test that hits real file I/O must use `os.tmpdir()` and clean up in `afterAll`.
- Flaky tests must be fixed or deleted — never marked `.skip` and left.
