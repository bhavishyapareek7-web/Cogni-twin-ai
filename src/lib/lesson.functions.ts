import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { diagramSchema, generatedLessonSchema, FREE_LESSON_SLIDES, PREMIUM_LESSON_SLIDES, type GeneratedLesson } from "@/lib/lesson-schema";
export type { GeneratedLesson } from "@/lib/lesson-schema";

async function callGateway(messages: Array<{ role: "system" | "user"; content: string }>) {
  const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
  const stream = await streamChatCompletion({ model: "google/gemini-3.5-flash", messages });
  let text = "";
  for await (const event of stream) text += event.choices?.[0]?.delta?.content ?? "";
  return text;
}

function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(start >= 0 ? cleaned.slice(start, end + 1) : cleaned);
}

export const generateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { topic: string }) =>
    z.object({ topic: z.string().trim().min(2).max(120) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<GeneratedLesson> => {
    const [{ getAccessSnapshot }, profileRes] = await Promise.all([
      import("@/lib/access.server"),
      context.supabase
        .from("profiles")
        .select("grade, board, target_exams, weak_subjects, explanation_style, language")
        .eq("id", context.userId)
        .maybeSingle(),
    ]);
    const access = await getAccessSnapshot(context.supabase, context.userId);
    const p = profileRes.data;
    const slideCount = access.premium ? PREMIUM_LESSON_SLIDES : FREE_LESSON_SLIDES;
    const personalization =
      access.premium && p
        ? `Personalize for this learner — target exams: ${(p.target_exams ?? []).join(", ") || "none"}, weak areas: ${(p.weak_subjects ?? []).join(", ") || "none"}, preferred explanation style: ${p.explanation_style ?? "balanced"}. Include exam-relevant depth and pre-empt common mistakes.`
        : "Use clear, accessible explanations with worked examples.";

    const raw = await callGateway([
      {
        role: "system",
        content:
          `You are a world-class teacher building an immersive slide lecture. Reply with JSON only: {"topic":string,"subject":string,"slides":[{"title":string,"bullets":[string,string,string],"visual":string,"diagram":string,"narration":string}],"quiz":{"question":string,"options":[string,string,string,string],"answerIndex":number,"explanation":string}}. Produce exactly ${slideCount} distinct slides: prerequisites, core ideas, labelled diagrams, worked examples, application, misconceptions, practice and recap. Every slide's 'diagram' must be valid, self-contained Mermaid source, starting with flowchart TD, sequenceDiagram or xychart-beta. Show REAL topic-specific relationships, structures, forces or measured plots, not decorative shapes or a list of bullet points. Use 3–8 short labelled nodes and meaningful labelled edges; quote all node labels. Use line breaks, no markdown fences, HTML, links, click actions or %% configuration. 'visual' captions the actual diagram. 'narration' is 2–3 natural spoken teaching sentences, explain the diagram and use a concrete analogy. Grade/class: ${p?.grade ?? "unspecified"}; board: ${p?.board ?? "unspecified"}; language: ${p?.language ?? "English"}. Strictly follow this class and board's syllabus for ALL learners; adapt out-of-syllabus requests to this level. ` + personalization,
      },
      { role: "user", content: `Teach me: ${data.topic}` },
    ]);
    return generatedLessonSchema.extend({ slides: generatedLessonSchema.shape.slides.length(slideCount) }).parse(parseJson(raw));
  });

export const generateLessonDiagram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topic: z.string().max(120), title: z.string().max(160), bullets: z.array(z.string().max(1000)).min(2).max(4) }).parse(input))
  .handler(async ({ data }) => {
    const raw = await callGateway([
      { role: "system", content: 'Return JSON only: {"diagram":string}. Draw a scientifically accurate, topic-specific educational diagram in valid Mermaid flowchart TD, sequenceDiagram or xychart-beta syntax. Use short quoted labels, meaningful labelled connections and 3–8 nodes. No HTML, links, directives or markdown fences.' },
      { role: "user", content: `${data.topic}: ${data.title}\n${data.bullets.join("\n")}` },
    ]);
    return z.object({ diagram: diagramSchema }).parse(parseJson(raw));
  });


export const askTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { topic: string; slideTitle: string; question: string }) =>
    z
      .object({
        topic: z.string().trim().min(1).max(120),
        slideTitle: z.string().trim().max(160),
        question: z.string().trim().min(1).max(600),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const answer = await callGateway([
      {
        role: "system",
        content:
          "You are EduTwin, a patient live tutor mid-lecture. Answer in at most 4 short sentences, plain language, one concrete analogy, no markdown headings.",
      },
      {
        role: "user",
        content: `Lesson: ${data.topic}. Current slide: ${data.slideTitle}. Student asks: ${data.question}`,
      },
    ]);
    return { answer: answer.trim() };
  });
