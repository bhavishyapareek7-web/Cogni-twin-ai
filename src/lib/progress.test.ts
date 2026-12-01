import { describe, expect, it } from "vitest";
import { buildConceptProgress, retentionFromEase, summarizeProgress } from "./progress";

const lesson = {
  topic: "Integration",
  subject: "Mathematics",
  completed: true,
  slideIndex: 4,
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const card = {
  topic: "Integration",
  ease: 2.25,
  reviews: 3,
  dueOn: "2026-12-01",
  updatedAt: "2026-12-01T11:00:00.000Z",
};

const test = {
  exam: "JEE Main",
  topic: "Integration",
  score: 12,
  total: 20,
  accuracy: 60,
  predictedPercentile: 55,
  rankLow: 1000,
  rankHigh: 1500,
  createdAt: "2026-12-01T12:00:00.000Z",
};

describe("real learner progress", () => {
  it("does not invent a score for a lesson with no test or revision evidence", () => {
    const [concept] = buildConceptProgress({ tests: [], cards: [], lessons: [lesson] });
    expect(concept).toMatchObject({
      confidence: null,
      mastery: "untouched",
      lessonsCompleted: 1,
      tests: 0,
      revisionReviews: 0,
    });
  });

  it("uses recorded test accuracy and card recall for topic confidence", () => {
    const [concept] = buildConceptProgress({ tests: [test], cards: [card], lessons: [lesson] });
    expect(retentionFromEase(card.ease)).toBe(50);
    expect(concept).toMatchObject({
      testAccuracy: 60,
      retention: 50,
      confidence: 55,
      mastery: "improving",
      tests: 1,
      revisionReviews: 3,
    });
  });

  it("summarises the student's real lesson, test and revision counts", () => {
    expect(summarizeProgress({ tests: [test], cards: [card], lessons: [lesson], today: "2026-12-02" })).toEqual({
      lessonsStarted: 1,
      lessonsCompleted: 1,
      testsTaken: 1,
      avgAccuracy: 60,
      revisionCards: 1,
      cardsReviewed: 1,
      revisionReviews: 3,
      retention: 50,
      dueToday: 1,
    });
  });
});
