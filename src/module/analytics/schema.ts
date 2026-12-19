import { z } from "zod";

export const transcriptEvidenceSchema = z.object({
  timestamp: z.string().min(1).max(24),
  excerpt: z.string().min(8).max(240),
}).strict();

export const relevanceResultSchema = z.object({
  videoAccessible: z.boolean(),
  transcriptAvailable: z.boolean(),
  developerRelevant: z.boolean(),
  reason: z.string().min(1).max(1200),
  transcriptEvidence: z.array(transcriptEvidenceSchema).max(3),
}).strict().superRefine((result, context) => {
  if (result.transcriptAvailable && result.transcriptEvidence.length === 0) {
    context.addIssue({ code: "custom", path: ["transcriptEvidence"], message: "Transcript availability requires at least one timestamped excerpt." });
  }
  if (!result.transcriptAvailable && result.transcriptEvidence.length > 0) {
    context.addIssue({ code: "custom", path: ["transcriptEvidence"], message: "Transcript evidence must be empty when no transcript is available." });
  }
  if (!result.videoAccessible && (result.transcriptAvailable || result.transcriptEvidence.length > 0)) {
    context.addIssue({ code: "custom", path: ["videoAccessible"], message: "An inaccessible video cannot have an available transcript or transcript evidence." });
  }
});

export const videoAnalysisResultSchema = z.object({
  summary: z.string().min(12).max(400),
  keyPoints: z.array(z.string().min(8).max(400)).min(3).max(5),
  mentionedProducts: z.array(z.string().min(1).max(100)).max(30),
  topicTags: z.array(z.string().min(1).max(48)).min(1).max(8),
}).strict();

export type RelevanceResult = z.infer<typeof relevanceResultSchema>;
export type VideoAnalysisResult = z.infer<typeof videoAnalysisResultSchema>;
