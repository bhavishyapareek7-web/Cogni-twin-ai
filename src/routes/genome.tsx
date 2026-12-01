import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Dna, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { masteryLabel, type Mastery } from "@/lib/progress";
import { getTwinOverview } from "@/lib/twin.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/genome")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Knowledge DNA — EduTwin AI" },
      { name: "description", content: "Topic-level mastery built from your real lessons, mock scores and revision recall." },
      { property: "og:title", content: "Knowledge DNA — EduTwin AI" },
      { property: "og:description", content: "Real topic progress from tests, lessons and revision—never sample concepts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Genome,
});

const masteryClasses: Record<Mastery, string> = {
  mastered: "border-mastered/50 bg-mastered/15 text-mastered",
  improving: "border-improving/50 bg-improving/15 text-improving",
  weak: "border-weak/50 bg-weak/15 text-weak",
  untouched: "border-untouched/60 bg-untouched/15 text-muted-foreground",
};

const dotClasses: Record<Mastery, string> = {
  mastered: "bg-mastered",
  improving: "bg-improving",
  weak: "bg-weak",
  untouched: "bg-untouched",
};

function Genome() {
  const load = useServerFn(getTwinOverview);
  const { data, isLoading, error } = useQuery({
    queryKey: ["twin-overview"],
    queryFn: () => load({}),
    retry: false,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const concepts = data?.concepts ?? [];
  const selected = concepts.find((concept) => concept.id === selectedId) ?? concepts[0];
  const subjects = [...new Set(concepts.map((concept) => concept.subject))];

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
          <Dna className="mx-auto size-8 text-muted-foreground" />
          <h1 className="mt-4 text-2xl font-black">Sign in to open Knowledge DNA</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your real topic activity will appear here.</p>
          <Button asChild className="mt-5 bg-neural"><Link to="/auth">Sign in</Link></Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
        <header>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Knowledge DNA</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Topics appear only after you study, test or revise them. Confidence uses recorded accuracy and recall.
          </p>
        </header>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(masteryLabel) as Mastery[]).map((mastery) => (
            <span key={mastery} className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs">
              <span className={cn("size-2 rounded-full", dotClasses[mastery])} />
              {masteryLabel[mastery]}
            </span>
          ))}
        </div>

        {!concepts.length ? (
          <section className="panel grid place-items-center gap-3 p-10 text-center">
            <Dna className="size-10 text-muted-foreground" />
            <h2 className="text-lg font-semibold">No learning activity yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Finish a classroom lesson, take a test or create revision cards. Your real topics will then appear here.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild className="bg-neural"><Link to="/classroom">Start a lesson</Link></Button>
              <Button asChild variant="outline"><Link to="/tests">Take a test</Link></Button>
            </div>
          </section>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="panel space-y-6 p-6">
              {subjects.map((subject) => (
                <div key={subject}>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">{subject}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {concepts.filter((concept) => concept.subject === subject).map((concept) => (
                      <button
                        key={concept.id}
                        type="button"
                        onClick={() => setSelectedId(concept.id)}
                        className={cn(
                          "rounded-xl border px-3.5 py-2 text-left text-sm transition-all hover:-translate-y-0.5",
                          masteryClasses[concept.mastery],
                          selected?.id === concept.id && "ring-2 ring-ring ring-offset-2 ring-offset-background",
                        )}
                      >
                        <span className="block font-semibold">{concept.label}</span>
                        <span className="text-[11px] opacity-80">
                          {concept.confidence === null ? "Not scored yet" : `${concept.confidence}% confidence`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>

            {selected && (
              <section className="panel p-6">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Topic report</p>
                <h2 className="mt-1 text-xl font-black">{selected.label}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{selected.subject} · {masteryLabel[selected.mastery]}</p>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span>Combined confidence</span>
                    <span className="font-semibold">{selected.confidence === null ? "—" : `${selected.confidence}%`}</span>
                  </div>
                  <Progress value={selected.confidence ?? 0} className="mt-2 h-2" />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Metric label="Mock tests" value={`${selected.tests}`} />
                  <Metric label="Test accuracy" value={selected.testAccuracy === null ? "—" : `${selected.testAccuracy}%`} />
                  <Metric label="Lessons completed" value={`${selected.lessonsCompleted} / ${selected.lessonsStarted}`} />
                  <Metric label="Revision reviews" value={`${selected.revisionReviews}`} />
                  <Metric label="Revision cards" value={`${selected.revisionCards}`} />
                  <Metric label="Recall retention" value={selected.retention === null ? "—" : `${selected.retention}%`} />
                </div>

                <div className="mt-5 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm leading-relaxed">
                  <span className="font-semibold text-primary-glow">Next step · </span>
                  {selected.confidence === null
                    ? `Complete a mock test or review cards on ${selected.label} to establish a real confidence score.`
                    : selected.confidence < 50
                      ? `Revise ${selected.label}, then retake a short test to check whether your accuracy improves.`
                      : selected.confidence < 75
                        ? `Keep practising ${selected.label} with mixed questions and spaced revision.`
                        : `Your recorded evidence is strong on ${selected.label}. Keep it fresh with spaced revision.`}
                </div>
                {selected.lastActivityAt && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Last recorded activity: {new Date(selected.lastActivityAt).toLocaleString()}
                  </p>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-black">{value}</p>
    </div>
  );
}
