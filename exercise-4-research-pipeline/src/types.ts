/**
 * Shared types for the research pipeline (Exercise 4).
 *
 * Every `Finding` carries PROVENANCE: the claim and its evidence are kept
 * linked to a source, so the synthesis subagent can preserve attribution.
 */
import { z } from "zod";

export const Finding = z.object({
  claim: z.string().min(1),
  evidence: z.string().min(1).describe("Short excerpt or paraphrase from the source."),
  sourceName: z.string().min(1).describe("URL for web sources, filename for documents."),
  publicationDate: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Finding = z.infer<typeof Finding>;

export const SubAgentSuccess = z.object({
  ok: z.literal(true),
  agentName: z.string(),
  query: z.string(),
  findings: z.array(Finding),
  coverageNote: z.string().nullable(),
  latencyMs: z.number(),
});

export const SubAgentFailure = z.object({
  ok: z.literal(false),
  agentName: z.string(),
  query: z.string(),
  failureType: z.enum(["timeout", "error", "empty_result"]),
  errorMessage: z.string(),
  partialFindings: z.array(Finding),
  latencyMs: z.number(),
});

export const SubAgentResult = z.discriminatedUnion("ok", [SubAgentSuccess, SubAgentFailure]);
export type SubAgentResult = z.infer<typeof SubAgentResult>;

export const SynthesisReport = z.object({
  question: z.string(),
  wellEstablished: z.array(Finding),
  contested: z.array(z.object({
    topic: z.string(),
    positions: z.array(Finding).min(2),
  })),
  coverageGaps: z.array(z.string()),
  sources: z.array(z.string()),
});
export type SynthesisReport = z.infer<typeof SynthesisReport>;
