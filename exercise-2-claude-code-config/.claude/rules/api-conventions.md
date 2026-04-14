---
description: Conventions that only apply when editing HTTP/API handler code.
paths: ["src/api/**/*", "src/api/**/*.ts"]
---

# API handler conventions

These rules ONLY load when Claude is editing files under `src/api/`.
They must not pollute conversations that only touch frontend code.

- Every handler validates its input with a Zod schema before doing any work.
- Errors return a stable shape:
  `{ error: { code: string; message: string; retryable: boolean } }`.
- Status codes:
  - 400 for validation failure.
  - 401/403 for auth issues.
  - 429 for rate-limit.
  - 500 for unexpected (log the error — never echo stack traces to clients).
- Never log the raw request body; redact `authorization`, `cookie`, `email`.
- Long-running handlers (>10s) must be moved to a background job.
