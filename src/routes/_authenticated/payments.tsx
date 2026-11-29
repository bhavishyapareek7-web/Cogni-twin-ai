import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PaymentPanel } from "@/components/PaymentPanel";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/payments")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Razorpay Payment — EduTwin AI" },
    { name: "description", content: "Choose your EduTwin AI monthly plan and manage your Razorpay subscription: Student ₹50 or Organisation ₹1,000." },
    { property: "og:title", content: "Razorpay Payment — EduTwin AI" },
    { property: "og:description", content: "Secure monthly subscription checkout and billing management for EduTwin AI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Payments,
});
function Payments() {
  return <AppShell><div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <Button asChild variant="ghost" size="sm"><Link to="/pricing"><ArrowLeft className="size-4" />All plans</Link></Button>
    <div className="mt-6 grid items-start gap-10 lg:grid-cols-2">
      <div><p className="text-xs uppercase tracking-widest text-accent">EduTwin AI Premium</p><h1 className="mt-3 text-3xl font-bold">Your learning.<br />One monthly plan.</h1><p className="mt-4 text-muted-foreground">Classroom first. A Twin that follows your progress. Practice that builds confidence.</p><ul className="mt-8 space-y-4 text-sm">{["Immersive AI lessons", "Personalized learning tools", "Revision, mock tests and study plans", "7-day trial for new subscribers"].map((item) => <li key={item} className="flex gap-3"><Check className="size-4 text-mastered" />{item}</li>)}</ul><Button asChild variant="outline" className="mt-8"><Link to="/classroom">Back to Classroom</Link></Button></div>
      <PaymentPanel />
    </div>
  </div></AppShell>;
}