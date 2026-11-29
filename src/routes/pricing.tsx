import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PlanCards } from "@/components/PlanCards";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pricing")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "Plans & Pricing — EduTwin AI" },
    { name: "description", content: "EduTwin AI plans for Indian learners: Student ₹50/month and Organisation ₹1,000/month, with a 7-day trial for new subscribers." },
    { property: "og:title", content: "Plans & Pricing — EduTwin AI" },
    { property: "og:description", content: "Choose a Student or Organisation monthly plan for your EduTwin AI classroom and learning tools." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Pricing,
});
function Pricing() {
  return <AppShell><div className="mx-auto max-w-4xl px-4 py-12 sm:px-6"><header className="mb-9 text-center"><p className="text-xs uppercase tracking-widest text-accent">EduTwin AI</p><h1 className="mt-3 text-3xl font-bold">Plans for your next chapter</h1><p className="mt-3 text-muted-foreground">7 days free for new subscribers. Monthly renewal. Cancel anytime.</p></header><PlanCards /><div className="mt-8 flex justify-center"><Button variant="ghost" asChild><Link to="/classroom">Explore the Classroom first</Link></Button></div></div></AppShell>;
}