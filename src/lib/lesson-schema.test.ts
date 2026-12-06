import { describe, expect, it } from "vitest";
import { diagramSchema, generatedLessonSchema, FREE_LESSON_SLIDES, PREMIUM_LESSON_SLIDES } from "./lesson-schema";

const slide = { title: "Energy transfer", bullets: ["Light enters", "Chemical energy is stored"], visual: "Photosynthesis energy flow", narration: "Plants convert light into chemical energy.", diagram: 'flowchart TD\nA["Sunlight"] -->|absorbed by| B["Chlorophyll"]\nB --> C["Chemical energy"]' };
const lesson = (count: number) => ({ topic: "Photosynthesis", subject: "Biology", slides: Array.from({ length: count }, () => slide), quiz: { question: "Energy source?", options: ["Sunlight", "Sound", "Wind", "Coal"], answerIndex: 0, explanation: "Chlorophyll absorbs light." } });
describe("longer illustrated lessons", () => {
  it("free lessons have 8 slides rather than 4", () => {
    expect(FREE_LESSON_SLIDES).toBe(8);
    expect(generatedLessonSchema.safeParse(lesson(8)).success).toBe(true);
    expect(generatedLessonSchema.safeParse(lesson(4)).success).toBe(false);
  });
  it("supports 12 Premium slides rather than 6", () => {
    expect(PREMIUM_LESSON_SLIDES).toBe(12);
    expect(generatedLessonSchema.safeParse(lesson(12)).success).toBe(true);
    expect(generatedLessonSchema.safeParse(lesson(13)).success).toBe(false);
  });
  it("requires a real diagram on every new slide", () => {
    const input = lesson(8);
    input.slides[0] = { ...slide, diagram: "" };
    expect(generatedLessonSchema.safeParse(input).success).toBe(false);
  });
  it("rejects interactive links and embedded configuration in diagrams", () => {
    expect(diagramSchema.safeParse(slide.diagram).success).toBe(true);
    expect(diagramSchema.safeParse(slide.diagram + '\nclick A "https://example.com"').success).toBe(false);
    expect(diagramSchema.safeParse('%%{init: {}}%%\n' + slide.diagram).success).toBe(false);
  });
});