import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Flame,
  Layers,
  Loader2,
  Target,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getTwinOverview } from "@/lib/twin.functions";

export const Route = createFileRoute("/dashboard")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Twin Dashboard — EduTwin AI" },
      {
        name: "description",
        content: "Your real lesson, mock-test and revision activity, with topic-level progress from your AI twin.",
      },
      { property: "og:title", content: "Twin Dashboard — EduTwin AI" },
      { property: "og:description", content: "Real scores, revision counts and learning activity—never sample data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const load = useServerFn(getTwinOverview);
  const { data, isLoading, error } = useQuery({
    queryKey: ["twin-overview"],
    queryFn: () => load({}),
    retry: false,
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="grid min-h-[50vh] place-items-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <Brain className="mx-auto size-8 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-black">Sign in to open your Twin</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your real lessons, tests and revision progress will appear here.
          </p>
          <Button asChild className="mt-5 bg-neural">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const { profile, summary, latestTest, recentTests, recentSessions, concepts } = data;
  const scoredTopics = concepts
    .filter((concept) => concept.confidence !== null)
    .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  const strongest = scoredTopics[0];
  const weakest = scoredTopics.at(-1);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-black tracking-tight sm:text-3xl">
              {profile?.display_name ? `${profile.display_name}'s Twin` : "Your learning Twin"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[profile?.grade, profile?.board, profile?.target_exams.join(", ")].filter(Boolean).join(" · ") ||
                "Built only from your recorded learning activity."}
            </p>
          </div>
          <Button asChild className="shrink-0 bg-neural glow">
            <Link to="/classroom">
              Start session <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            icon={BookOpen}
            label="Lessons completed"
            value={`${summary.lessonsCompleted}`}
            detail={`${summary.lessonsStarted} lessons started`}
          />
          <Stat
            icon={Target}
            label="Mock accuracy"
            value={summary.avgAccuracy === null ? "—" : `${summary.avgAccuracy}%`}
            detail={`${summary.testsTaken} tests taken`}
          />
          <Stat
            icon={Layers}
            label="Revision reviews"
            value={`${summary.revisionReviews}`}
            detail={`${summary.cardsReviewed} cards reviewed · ${summary.dueToday} due`}
          />
          <Stat
            icon={Flame}
            label="Study streak"
            value={`${profile?.streak_days ?? 0} days`}
            detail={`Level ${profile?.level ?? 1} · ${profile?.xp ?? 0} XP`}
          />
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <section className="panel p-6">
            <h2 className="text-lg font-semibold">Twin memory</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Doubts, mistakes and revision events recorded from your own activity.
            </p>
            {data.memory.length ? (
              <ul className="mt-5 space-y-3">
                {data.memory.map((item, index) => (
                  <li
                    key={`${item.created_at}-${index}`}
                    className="rounded-xl border border-border bg-surface-2/60 p-4 text-sm leading-relaxed"
                  >
                    <span className="mr-2 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary-glow">
                      {item.kind}
                    </span>
                    {item.topic && <span className="mr-2 font-medium">{item.topic} · </span>}
                    {item.note}
                    <span className="mt-2 block text-xs text-muted-foreground">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                text="Ask a doubt, finish a test or review a card and your Twin will record it here."
                to="/doubts"
                action="Ask a doubt"
              />
            )}
          </section>

          <section className="panel p-6">
            <h2 className="text-lg font-semibold">Latest mock result</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {latestTest
                ? `${latestTest.exam} · ${latestTest.topic} · ${new Date(latestTest.createdAt).toLocaleDateString()}`
                : "No mock test has been submitted yet."}
            </p>
            {latestTest ? (
              <>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Metric label="Score" value={`${latestTest.score} / ${latestTest.total}`} accent />
                  <Metric label="Accuracy" value={`${latestTest.accuracy}%`} />
                  <Metric
                    label="Estimated percentile"
                    value={latestTest.predictedPercentile === null ? "—" : `${latestTest.predictedPercentile}`}
                  />
                  <Metric
                    label="Estimated rank range"
                    value={
                      latestTest.rankLow !== null && latestTest.rankHigh !== null
                        ? `${latestTest.rankLow}–${latestTest.rankHigh}`
                        : "—"
                    }
                  />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Percentile and rank are estimates calculated from this saved attempt, not official results.
                </p>
              </>
            ) : (
              <EmptyState text="Take your first mock test to see a real score." to="/tests" action="Start a test" />
            )}
            <div className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
              <p className="rounded-lg border border-border bg-surface-2/60 px-3 py-2">
                <span className="text-muted-foreground">Strongest scored topic · </span>
                {strongest ? `${strongest.label} (${strongest.confidence}%)` : "Not enough scores yet"}
              </p>
              <p className="rounded-lg border border-border bg-surface-2/60 px-3 py-2">
                <span className="text-muted-foreground">Topic to revisit · </span>
                {weakest ? `${weakest.label} (${weakest.confidence}%)` : "Not enough scores yet"}
              </p>
            </div>
          </section>
        </div>

        <section className="panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Recent test scores</h2>
              <p className="mt-1 text-sm text-muted-foreground">Every row is a saved attempt.</p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/tests">Take another test</Link>
            </Button>
          </div>
          {recentTests.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Exam</th>
                    <th className="py-2 pr-4">Topic</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2 pr-4">Accuracy</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTests.map((test, index) => (
                    <tr key={`${test.createdAt}-${index}`} className="border-t border-border/70">
                      <td className="py-2.5 pr-4">{test.exam}</td>
                      <td className="py-2.5 pr-4">{test.topic}</td>
                      <td className="py-2.5 pr-4 font-semibold">{test.score}/{test.total}</td>
                      <td className="py-2.5 pr-4">{test.accuracy}%</td>
                      <td className="py-2.5 text-muted-foreground">
                        {new Date(test.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Your submitted tests will appear here.</p>
          )}
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel p-6">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-accent" />
              <h2 className="text-lg font-semibold">Current study strategy</h2>
            </div>
            {data.planRationale ? (
              <>
                <p className="mt-4 text-sm leading-relaxed">{data.planRationale}</p>
                <p className="mt-2 text-xs text-muted-foreground">Week starting {data.planWeekStart}</p>
              </>
            ) : (
              <EmptyState
                text="No weekly AI strategy has been generated yet."
                to="/planner"
                action="Build my study plan"
              />
            )}
          </section>

          <section className="panel p-6">
            <h2 className="text-lg font-semibold">Recent lessons</h2>
            {recentSessions.length ? (
              <ul className="mt-4 space-y-2">
                {recentSessions.map((session, index) => (
                  <li key={`${session.updatedAt}-${index}`} className="rounded-lg border border-border bg-surface-2/60 p-3 text-sm">
                    <span className="font-medium">{session.topic}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {session.completed ? "Completed" : `In progress · slide ${session.slideIndex + 1}`} · {session.subject}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState text="Your classroom sessions will appear here." to="/classroom" action="Open Classroom" />
            )}
          </section>
        </div>

        <section className="panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Topic confidence</h2>
              <p className="mt-1 text-sm text-muted-foreground">Calculated from saved test accuracy and revision recall.</p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link to="/genome">Open Knowledge DNA</Link>
            </Button>
          </div>
          {concepts.length ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {concepts.slice(0, 6).map((concept) => (
                <div key={concept.id} className="rounded-xl border border-border bg-surface-2/60 p-4">
                  <p className="font-semibold">{concept.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {concept.tests} tests · {concept.revisionReviews} reviews
                  </p>
                  <Progress value={concept.confidence ?? 0} className="mt-3 h-2" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {concept.confidence === null ? "Not scored yet" : `${concept.confidence}% confidence`}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Study a topic to start building your Knowledge DNA.</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value, detail }: { icon: typeof Brain; label: string; value: string; detail: string }) {
  return (
    <div className="panel p-5">
      <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5 text-primary-glow" /> {label}
      </p>
      <p className="mt-2 text-3xl font-black text-gradient">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-black ${accent ? "text-gradient" : ""}`}>{value}</p>
    </div>
  );
}

function EmptyState({ text, to, action }: { text: string; to: string; action: string }) {
  return (
    <div className="mt-5 rounded-xl border border-dashed border-border p-4">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild size="sm" variant="outline" className="mt-3">
        <Link to={to}>{action}</Link>
      </Button>
    </div>
  );
}
