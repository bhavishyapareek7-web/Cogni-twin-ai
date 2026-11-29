import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, GraduationCap, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PlanCards() {
  return <div className="grid gap-5 sm:grid-cols-2">
    {[
      { name: "Student", price: "₹50", icon: GraduationCap, benefits: ["Immersive Classroom & AI Twin", "Mock tests, revision & study plans", "Premium learning tools"] },
      { name: "Organisation", price: "₹1,000", icon: Building2, benefits: ["Organisation dashboard", "Manage students and teachers", "Assigned-student progress"] },
    ].map((plan) => <article key={plan.name} className="flex flex-col rounded-lg border border-border bg-card p-6">
      <plan.icon className="size-6 text-accent" />
      <h2 className="mt-4 text-xl font-semibold">{plan.name}</h2>
      <p className="mt-3 text-4xl font-bold">{plan.price}<span className="text-sm font-normal text-muted-foreground"> / month</span></p>
      <ul className="my-6 flex-1 space-y-3 text-sm text-muted-foreground">{plan.benefits.map((benefit) => <li key={benefit} className="flex gap-2"><Check className="size-4 shrink-0 text-mastered" />{benefit}</li>)}</ul>
      <Button asChild><Link to="/payments">Continue to payment <ArrowRight className="size-4" /></Link></Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">7-day trial for first-time subscribers</p>
    </article>)}
  </div>;
}