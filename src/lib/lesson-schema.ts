import { z } from "zod";

export const FREE_LESSON_SLIDES = 8;
export const PREMIUM_LESSON_SLIDES = 12;
export const diagramSchema = z.string().trim().min(10).max(5000).refine(
  (source) => /^(flowchart|graph|sequenceDiagram|mindmap|xychart-beta|stateDiagram-v2)\b/.test(source) && !/%%\{|click\s|<\/?(?:script|iframe|img)|https?:/i.test(source),
  "Use a self-contained educational diagram without links or configuration directives.",
);
export const slideSchema = z.object({
  title: z.string(),
  bullets: z.array(z.string()).min(2).max(4),
  visual: z.string(),
  narration: z.string(),
  diagram: diagramSchema.optional(), // Older saved lessons remain resumable.
});
export const lessonSchema = z.object({
  topic: z.string(),
  subject: z.string(),
  slides: z.array(slideSchema).min(3).max(PREMIUM_LESSON_SLIDES),
  quiz: z.object({
    question: z.string(),
    options: z.array(z.string()).length(4),
    answerIndex: z.number().int().min(0).max(3),
    explanation: z.string(),
  }),
});
export const generatedLessonSchema = lessonSchema.extend({
  slides: z.array(slideSchema.extend({ diagram: diagramSchema })).min(FREE_LESSON_SLIDES).max(PREMIUM_LESSON_SLIDES),
});
export type GeneratedLesson = z.infer<typeof lessonSchema>;