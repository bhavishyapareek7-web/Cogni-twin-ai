import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Presentation, Brain, Target, Mic, NotebookPen, Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { LearningJourney } from "@/components/LearningJourney";
import classroomImage from "@/assets/learning-classroom.jpg";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "EduTwin AI — Classroom, AI Twin & Exam Practice" },
    { name: "description", content: "Learn in an immersive AI classroom, review your AI Twin and practise for JEE, NEET, CUET and boards. Student plans from ₹50/month." },
    { property: "og:title", content: "EduTwin AI — Classroom, AI Twin & Exam Practice" },
    { property: "og:description", content: "Your learning journey starts in the Classroom, continues with your AI Twin and grows with exam practice." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Landing,
});
function Landing() {
  return <AppShell>
    <section className="relative isolate overflow-hidden">
      <img src={classroomImage} alt="Illustration of an Indian student attending a physics lesson at a study desk" width={1600} height={912} className="absolute inset-0 -z-20 h-full w-full object-cover object-right" />
      <div className="landing-shade absolute inset-0 -z-10" />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
        <div className="max-w-lg">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent"><span className="size-1.5 rounded-full bg-mastered" />For JEE · NEET · CUET · Boards</p>
          <h1 className="mt-5 text-5xl font-bold leading-tight sm:text-6xl">EduTwin AI</h1>
          <p className="mt-3 text-2xl font-semibold">Your classroom.<br />Your twin. Your next step.</p>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-foreground/80">Start with a lesson. Build understanding with your AI Twin. Turn what you learn into exam-ready confidence.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg"><Link to="/classroom">Enter Classroom <ArrowRight className="size-4" /></Link></Button><Button asChild size="lg" variant="outline" className="bg-background/60"><Link to="/pricing">View plans</Link></Button><Button asChild size="lg" variant="outline" className="bg-background/60"><a href="/downloads/edutwin-ai.apk" download="edutwin-ai.apk"><Download className="size-4" />Download Android app</a></Button></div>
          <p className="mt-3 text-xs text-foreground/80">Android 8+ · APK download · Internet required</p>
          <p className="mt-4 text-xs text-foreground/80">Student ₹50/month · Organisation ₹1,000/month</p>
        </div>
      </div>
    </section>
    <section className="border-y border-border bg-background"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><LearningJourney /></div></section>
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-accent">A connected learning journey</p><h2 className="mt-2 text-2xl font-bold">One lesson leads to the next breakthrough.</h2></div><Button asChild variant="ghost"><Link to="/pricing">7-day free trial <ArrowRight className="size-4" /></Link></Button></div>
      <div className="grid gap-5 md:grid-cols-3">{[
        { number: "01", icon: Presentation, title: "Classroom", body: "Explore a topic with visual lessons, voice conversations, notes and quizzes.", to: "/classroom", action: "Start learning" },
        { number: "02", icon: Brain, title: "AI Twin", body: "Bring your learning together: progress, knowledge gaps and your next study goals.", to: "/dashboard", action: "Meet your Twin" },
        { number: "03", icon: Target, title: "Practice & progress", body: "Challenge yourself with mock tests, review explanations and plan your revision.", to: "/tests", action: "Take a test" },
      ].map((step) => <article key={step.number} className="flex flex-col rounded-lg border border-border bg-card p-6"><div className="flex items-center justify-between"><step.icon className="size-6 text-accent" /><span className="text-sm text-muted-foreground">{step.number}</span></div><h3 className="mt-5 text-xl font-semibold">{step.title}</h3><p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p><Button asChild variant="ghost" className="mt-5 justify-start px-0"><Link to={step.to}>{step.action}<ArrowRight className="size-4" /></Link></Button></article>)}</div>
    </section>
    <section className="border-t border-border bg-surface"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-8 sm:px-6"><div><h2 className="text-xl font-semibold">Prepare for your exam</h2><p className="mt-2 text-sm text-muted-foreground">Mock tests with results and explanations</p></div><div className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/jee-mock-test">JEE Main</Link></Button><Button asChild variant="outline"><Link to="/cuet-mock-test">CUET UG</Link></Button><Button asChild variant="outline"><Link to="/nta-mock-test">NTA · JEE, NEET & CUET</Link></Button></div></div></section>
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6"><span>EduTwin AI · Learning that learns you</span><div className="flex gap-4"><span className="flex items-center gap-1"><Mic className="size-3" />Voice</span><span className="flex items-center gap-1"><NotebookPen className="size-3" />Notes & quizzes</span><Link to="/pricing">Plans & pricing</Link></div></footer>
  </AppShell>;
}
