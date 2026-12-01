import { BookOpen, Brain, CalendarDays, Clock3, Layers, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { masteryLabel, type StudentReportCard as ReportCardData } from "@/lib/progress";

function date(value: string): string {
  return new Date(value).toLocaleString();
}

export function StudentReportCard({ report, onClose }: { report: ReportCardData; onClose?: () => void }) {
  const { student, summary } = report;
  return (
    <section className="panel space-y-6 p-5 sm:p-6" aria-label={`Report card for ${student.name}`}>
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Learner report card</p>
          <h2 className="mt-1 text-2xl font-black">{student.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[student.email, student.grade, student.board, student.examGoal].filter(Boolean).join(" · ") || "No profile details added"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Level {student.level} · {student.xp} XP · {student.streakDays}-day streak · Joined {date(student.joinedAt)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>Print</Button>
          {onClose && <Button type="button" size="sm" variant="ghost" onClick={onClose}>Close</Button>}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Summary icon={BookOpen} label="Lessons" value={`${summary.lessonsCompleted}/${summary.lessonsStarted}`} hint="completed / started" />
        <Summary icon={Target} label="Tests" value={`${summary.testsTaken}`} hint={summary.avgAccuracy === null ? "No scores" : `${summary.avgAccuracy}% average`} />
        <Summary icon={Layers} label="Revision" value={`${summary.revisionReviews}`} hint={`${summary.cardsReviewed} cards reviewed`} />
        <Summary icon={Brain} label="Doubts" value={`${summary.doubtsAsked}`} hint={`${summary.notesCreated} study packs`} />
        <Summary icon={Clock3} label="Focused time" value={`${summary.focusedMinutes}m`} hint={`${summary.studyPoints} study points`} />
        <Summary icon={CalendarDays} label="Best score" value={summary.bestScore === null ? "—" : `${summary.bestScore}%`} hint={summary.retention === null ? "No recall score" : `${summary.retention}% retention`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <h3 className="font-semibold">Topic progress</h3>
          {report.concepts.length ? (
            <div className="mt-3 space-y-3">
              {report.concepts.slice(0, 12).map((concept) => (
                <div key={concept.id} className="rounded-xl border border-border bg-surface-2/60 p-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{concept.label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {concept.confidence === null ? masteryLabel[concept.mastery] : `${concept.confidence}% · ${masteryLabel[concept.mastery]}`}
                    </span>
                  </div>
                  <Progress value={concept.confidence ?? 0} className="mt-2 h-1.5" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {concept.tests} tests · {concept.lessonsCompleted} lessons done · {concept.revisionReviews} reviews
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No topic activity recorded yet.</p>
          )}
        </section>

        <section>
          <h3 className="font-semibold">Recent mock tests</h3>
          {report.tests.length ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr><th className="py-2 pr-3">Exam / topic</th><th className="py-2 pr-3">Score</th><th className="py-2 pr-3">Accuracy</th><th className="py-2">Date</th></tr>
                </thead>
                <tbody>
                  {report.tests.slice(0, 12).map((test, index) => (
                    <tr key={`${test.createdAt}-${index}`} className="border-t border-border/70">
                      <td className="py-2.5 pr-3"><span className="block">{test.exam}</span><span className="text-xs text-muted-foreground">{test.topic}</span></td>
                      <td className="py-2.5 pr-3 font-medium">{test.score}/{test.total}</td>
                      <td className="py-2.5 pr-3">{test.accuracy}%</td>
                      <td className="py-2.5 text-xs text-muted-foreground">{new Date(test.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No mock tests submitted yet.</p>
          )}
          {report.latestPlan && (
            <div className="mt-4 rounded-xl border border-border bg-surface-2/60 p-3 text-sm">
              <p className="font-medium">Latest study plan · {report.latestPlan.weekStart}</p>
              <p className="mt-1 text-muted-foreground">{report.latestPlan.rationale ?? "Plan saved without a rationale."}</p>
            </div>
          )}
        </section>
      </div>

      <section>
        <h3 className="font-semibold">Activity timeline</h3>
        <p className="mt-1 text-xs text-muted-foreground">Lessons, scores, revision, doubts, notes, points and plans in one record.</p>
        {report.activities.length ? (
          <ol className="mt-4 space-y-2">
            {report.activities.map((activity) => (
              <li key={activity.id} className="grid gap-1 rounded-xl border border-border bg-surface-2/60 p-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <time className="text-xs text-muted-foreground">{date(activity.at)}</time>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{activity.title}</p>
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">{activity.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No learning activity recorded yet.</p>
        )}
      </section>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <span>Report generated {date(report.generatedAt)}</span>
        <span>{report.aiUsage.length ? report.aiUsage.map((item) => `${item.kind}: ${item.amount}`).join(" · ") : "No AI usage recorded"}</span>
      </footer>
    </section>
  );
}

function Summary({ icon: Icon, label, value, hint }: { icon: typeof Brain; label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3">
      <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground"><Icon className="size-3.5" />{label}</p>
      <p className="mt-2 text-xl font-black">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}
