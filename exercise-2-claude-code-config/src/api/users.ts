/**
 * Sample API handler used to demonstrate the api-conventions rule.
 * Edit this file in Claude Code — the rule at .claude/rules/api-conventions.md
 * will auto-load because its glob matches `src/api/**/*`.
 */
import { z } from "zod";

const CreateUserInput = z.object({
  email: z.string().email(),
  name: z.string().min(1),
});

export async function createUser(body: unknown) {
  const parsed = CreateUserInput.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: {
          code: "validation_failed",
          message: parsed.error.issues.map(i => i.message).join("; "),
          retryable: false,
        },
      },
    };
  }
  // ...persist user...
  return { status: 201, body: { id: "u_123", ...parsed.data } };
}
