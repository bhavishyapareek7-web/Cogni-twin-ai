import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  buildConceptProgress,
  summarizeProgress,
  type ProgressCard,
  type ProgressLesson,
  type ReportActivity,
  type ReportTest,
  type StudentReportCard,
} from "@/lib/progress";

type AdminClient = SupabaseClient<Database>;

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function testAnalysis(value: unknown) {
  const analysis =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  return {
    correct: numeric(analysis["correct"]),
    wrong: numeric(analysis["wrong"]),
    skipped: numeric(analysis["skipped"]),
    seconds: numeric(analysis["seconds"]),
    weakSubtopics: Array.isArray(analysis["weakSubtopics"])
      ? analysis["weakSubtopics"].filter((item): item is string => typeof item === "string")
      : [],
  };
}

function average(values: number[]): number | null {
  return values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;
}

/** Admin-only aggregation. Callers must authorise the target user before invoking this. */
export async function buildStudentReportCard(
  admin: AdminClient,
  userId: string,
  email: string | null = null,
): Promise<StudentReportCard> {
  const [profileRes, testsRes, cardsRes, lessonsRes, memoryRes, notesRes, pointsRes, plansRes, usageRes] =
    await Promise.all([
      admin
        .from("profiles")
        .select(
          "display_name, grade, board, exam_goal, target_exams, xp, level, streak_days, last_active_on, created_at",
        )
        .eq("id", userId)
        .maybeSingle(),
      admin
        .from("mock_tests")
        .select(
          "id, exam, topic, score, total, accuracy, predicted_percentile, rank_low, rank_high, analysis, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5000),
      admin
        .from("flashcards")
        .select("id, topic, ease, reviews, due_on, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(5000),
      admin
        .from("lesson_sessions")
        .select("id, topic, subject, completed, slide_index, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(5000),
      admin
        .from("twin_memory")
        .select("id, kind, topic, note, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5000),
      admin
        .from("notes")
        .select("id, title, topic, kind, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5000),
      admin
        .from("point_ledger")
        .select("id, kind, points, note, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(5000),
      admin
        .from("study_plans")
        .select("id, week_start, rationale, updated_at")
        .eq("user_id", userId)
        .order("week_start", { ascending: false })
        .limit(100),
      admin.from("ai_usage").select("kind, amount").eq("user_id", userId).limit(5000),
    ]);

  if (!profileRes.data) throw new Error("Student profile not found.");

  const tests: ReportTest[] = (testsRes.data ?? []).map((row) => ({
    exam: row.exam,
    topic: row.topic,
    score: Number(row.score),
    total: Number(row.total),
    accuracy: Number(row.accuracy),
    predictedPercentile: row.predicted_percentile,
    rankLow: row.rank_low,
    rankHigh: row.rank_high,
    createdAt: row.created_at,
    ...testAnalysis(row.analysis),
  }));
  const cards: ProgressCard[] = (cardsRes.data ?? []).map((row) => ({
    topic: row.topic,
    ease: Number(row.ease),
    reviews: row.reviews,
    dueOn: row.due_on,
    updatedAt: row.updated_at,
  }));
  const lessons: ProgressLesson[] = (lessonsRes.data ?? []).map((row) => ({
    topic: row.topic,
    subject: row.subject,
    completed: row.completed,
    slideIndex: row.slide_index,
    updatedAt: row.updated_at,
  }));
  const memory = memoryRes.data ?? [];
  const notes = notesRes.data ?? [];
  const points = pointsRes.data ?? [];
  const plans = plansRes.data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const summary = summarizeProgress({ tests, cards, lessons, today });

  const activities: ReportActivity[] = [];
  for (const [index, row] of (testsRes.data ?? []).slice(0, 30).entries()) {
    const test = tests[index]!;
    activities.push({
      id: `test-${row.id}`,
      type: "test",
      title: `${row.exam}: ${test.score}/${test.total} marks`,
      detail: `${row.topic} · ${test.accuracy}% accuracy`,
      at: row.created_at,
    });
  }
  for (const row of (lessonsRes.data ?? []).slice(0, 30)) {
    activities.push({
      id: `lesson-${row.id}`,
      type: "lesson",
      title: row.completed ? "Completed a lesson" : "Worked on a lesson",
      detail: `${row.topic}${row.subject ? ` · ${row.subject}` : ""} · slide ${row.slide_index + 1}`,
      at: row.updated_at,
    });
  }
  for (const row of (cardsRes.data ?? []).filter((card) => card.reviews > 0).slice(0, 15)) {
    activities.push({
      id: `revision-${row.id}`,
      type: "revision",
      title: "Reviewed a revision card",
      detail: `${row.topic} · ${row.reviews} total reviews`,
      at: row.updated_at,
    });
  }
  for (const row of memory.slice(0, 30)) {
    const isDoubt = row.kind === "doubt";
    activities.push({
      id: `memory-${row.id}`,
      type: isDoubt ? "doubt" : "memory",
      title:
        row.kind === "doubt"
          ? "Asked a doubt"
          : row.kind === "forgot"
            ? "Marked a revision card as forgotten"
            : row.kind === "mistake"
              ? "Recorded test mistakes"
              : row.kind === "wellbeing"
                ? "Completed a wellbeing check-in"
                : row.kind === "onboarding"
                  ? "Updated the learning profile"
                  : "Updated Twin memory",
      detail: row.note,
      at: row.created_at,
    });
  }
  for (const row of notes.slice(0, 20)) {
    activities.push({
      id: `note-${row.id}`,
      type: "note",
      title: "Created a study pack",
      detail: `${row.title} · ${row.kind}`,
      at: row.created_at,
    });
  }
  for (const row of points.slice(0, 20)) {
    activities.push({
      id: `points-${row.id}`,
      type: "points",
      title: row.points >= 0 ? `Earned ${row.points} points` : `Spent ${Math.abs(row.points)} points`,
      detail: row.note,
      at: row.created_at,
    });
  }
  for (const row of plans.slice(0, 5)) {
    activities.push({
      id: `plan-${row.id}`,
      type: "plan",
      title: "Updated the weekly study plan",
      detail: row.rationale ?? `Week starting ${row.week_start}`,
      at: row.updated_at,
    });
  }
  activities.sort((a, b) => b.at.localeCompare(a.at));

  const usageByKind = new Map<string, number>();
  for (const row of usageRes.data ?? []) {
    usageByKind.set(row.kind, (usageByKind.get(row.kind) ?? 0) + Number(row.amount));
  }
  const studyPoints = points
    .filter((row) => row.kind === "study" && row.points > 0)
    .reduce((sum, row) => sum + row.points, 0);
  const bestScore = average(
    tests
      .filter((test) => test.total > 0)
      .map((test) => Math.round((Math.max(0, test.score) / test.total) * 100)),
  );
  const latestPlan = plans[0];

  return {
    student: {
      id: userId,
      name: profileRes.data.display_name ?? "Student",
      email,
      grade: profileRes.data.grade,
      board: profileRes.data.board,
      examGoal: profileRes.data.exam_goal,
      targetExams: profileRes.data.target_exams,
      xp: profileRes.data.xp,
      level: profileRes.data.level,
      streakDays: profileRes.data.streak_days,
      lastActiveOn: profileRes.data.last_active_on,
      joinedAt: profileRes.data.created_at,
    },
    generatedAt: new Date().toISOString(),
    summary: {
      ...summary,
      bestScore,
      doubtsAsked: memory.filter((row) => row.kind === "doubt").length,
      notesCreated: notes.length,
      studyPoints,
      focusedMinutes: studyPoints,
    },
    concepts: buildConceptProgress({ tests, cards, lessons }),
    tests: tests.slice(0, 50),
    recentLessons: lessons.slice(0, 20),
    recentNotes: notes.slice(0, 20).map((row) => ({
      title: row.title,
      topic: row.topic,
      kind: row.kind,
      createdAt: row.created_at,
    })),
    latestPlan: latestPlan
      ? {
          weekStart: latestPlan.week_start,
          rationale: latestPlan.rationale,
          updatedAt: latestPlan.updated_at,
        }
      : null,
    aiUsage: [...usageByKind.entries()].map(([kind, amount]) => ({ kind, amount })),
    activities: activities.slice(0, 50),
  };
}
