export type Mastery = "mastered" | "improving" | "weak" | "untouched";

export type ProgressTest = {
  exam: string;
  topic: string;
  score: number;
  total: number;
  accuracy: number;
  predictedPercentile: number | null;
  rankLow: number | null;
  rankHigh: number | null;
  createdAt: string;
};

export type ProgressCard = {
  topic: string;
  ease: number;
  reviews: number;
  dueOn: string;
  updatedAt: string;
};

export type ProgressLesson = {
  topic: string;
  subject: string;
  completed: boolean;
  slideIndex: number;
  updatedAt: string;
};

export type ConceptProgress = {
  id: string;
  label: string;
  subject: string;
  mastery: Mastery;
  confidence: number | null;
  testAccuracy: number | null;
  retention: number | null;
  tests: number;
  lessonsStarted: number;
  lessonsCompleted: number;
  revisionCards: number;
  revisionReviews: number;
  lastActivityAt: string | null;
};

export type ProgressSummary = {
  lessonsStarted: number;
  lessonsCompleted: number;
  testsTaken: number;
  avgAccuracy: number | null;
  revisionCards: number;
  cardsReviewed: number;
  revisionReviews: number;
  retention: number | null;
  dueToday: number;
};

export const masteryLabel: Record<Mastery, string> = {
  mastered: "Mastered",
  improving: "Improving",
  weak: "Needs work",
  untouched: "Not scored yet",
};

function average(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function retentionFromEase(ease: number): number {
  return Math.round(Math.max(0, Math.min(100, ((ease - 1.3) / 1.9) * 100)));
}

function latest(current: string | null, candidate: string): string {
  return !current || candidate > current ? candidate : current;
}

/** Builds topic progress only from recorded tests, lessons and revision cards. */
export function buildConceptProgress(input: {
  tests: ProgressTest[];
  cards: ProgressCard[];
  lessons: ProgressLesson[];
}): ConceptProgress[] {
  type MutableConcept = ConceptProgress & { testScores: number[]; retentionScores: number[] };
  const topics = new Map<string, MutableConcept>();

  const get = (rawTopic: string, subject: string) => {
    const label = rawTopic.trim();
    if (!label) return null;
    const id = label.toLocaleLowerCase();
    let concept = topics.get(id);
    if (!concept) {
      concept = {
        id,
        label,
        subject: subject.trim() || "General",
        mastery: "untouched",
        confidence: null,
        testAccuracy: null,
        retention: null,
        tests: 0,
        lessonsStarted: 0,
        lessonsCompleted: 0,
        revisionCards: 0,
        revisionReviews: 0,
        lastActivityAt: null,
        testScores: [],
        retentionScores: [],
      };
      topics.set(id, concept);
    } else if (concept.subject === "General" && subject.trim()) {
      concept.subject = subject.trim();
    }
    return concept;
  };

  for (const test of input.tests) {
    const concept = get(test.topic, test.exam);
    if (!concept) continue;
    concept.tests += 1;
    concept.testScores.push(Number(test.accuracy));
    concept.lastActivityAt = latest(concept.lastActivityAt, test.createdAt);
  }

  for (const card of input.cards) {
    const concept = get(card.topic, "Revision");
    if (!concept) continue;
    concept.revisionCards += 1;
    concept.revisionReviews += card.reviews;
    if (card.reviews > 0) concept.retentionScores.push(retentionFromEase(Number(card.ease)));
    concept.lastActivityAt = latest(concept.lastActivityAt, card.updatedAt);
  }

  for (const lesson of input.lessons) {
    const concept = get(lesson.topic, lesson.subject || "Lesson");
    if (!concept) continue;
    concept.lessonsStarted += 1;
    if (lesson.completed) concept.lessonsCompleted += 1;
    concept.lastActivityAt = latest(concept.lastActivityAt, lesson.updatedAt);
  }

  return [...topics.values()]
    .map(({ testScores, retentionScores, ...concept }) => {
      const testAccuracy = average(testScores);
      const retention = average(retentionScores);
      const confidence = average([...testScores, ...retentionScores]);
      const mastery: Mastery =
        confidence === null
          ? "untouched"
          : confidence >= 75
            ? "mastered"
            : confidence >= 50
              ? "improving"
              : "weak";
      return { ...concept, testAccuracy, retention, confidence, mastery };
    })
    .sort((a, b) =>
      a.lastActivityAt === b.lastActivityAt
        ? a.label.localeCompare(b.label)
        : (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""),
    );
}

export function summarizeProgress(input: {
  tests: ProgressTest[];
  cards: ProgressCard[];
  lessons: ProgressLesson[];
  today: string;
}): ProgressSummary {
  const reviewed = input.cards.filter((card) => card.reviews > 0);
  return {
    lessonsStarted: input.lessons.length,
    lessonsCompleted: input.lessons.filter((lesson) => lesson.completed).length,
    testsTaken: input.tests.length,
    avgAccuracy: average(input.tests.map((test) => Number(test.accuracy))),
    revisionCards: input.cards.length,
    cardsReviewed: reviewed.length,
    revisionReviews: input.cards.reduce((sum, card) => sum + card.reviews, 0),
    retention: average(reviewed.map((card) => retentionFromEase(Number(card.ease)))),
    dueToday: input.cards.filter((card) => card.dueOn <= input.today).length,
  };
}

export type ReportActivity = {
  id: string;
  type: "lesson" | "test" | "revision" | "doubt" | "note" | "points" | "plan" | "memory";
  title: string;
  detail: string;
  at: string;
};

export type ReportTest = ProgressTest & {
  correct: number | null;
  wrong: number | null;
  skipped: number | null;
  seconds: number | null;
  weakSubtopics: string[];
};

export type StudentReportCard = {
  student: {
    id: string;
    name: string;
    email: string | null;
    grade: string | null;
    board: string | null;
    examGoal: string | null;
    targetExams: string[];
    xp: number;
    level: number;
    streakDays: number;
    lastActiveOn: string | null;
    joinedAt: string;
  };
  generatedAt: string;
  summary: ProgressSummary & {
    bestScore: number | null;
    doubtsAsked: number;
    notesCreated: number;
    studyPoints: number;
    focusedMinutes: number;
  };
  concepts: ConceptProgress[];
  tests: ReportTest[];
  recentLessons: ProgressLesson[];
  recentNotes: Array<{ title: string; topic: string; kind: string; createdAt: string }>;
  latestPlan: { weekStart: string; rationale: string | null; updatedAt: string } | null;
  aiUsage: Array<{ kind: string; amount: number }>;
  activities: ReportActivity[];
};
