import { Link } from "@tanstack/react-router";
import { Check, ChevronRight } from "lucide-react";
import { learningJourney } from "@/lib/learning-journey";
import { cn } from "@/lib/utils";

export function LearningJourney({ current }: { current?: string }) {
  const active = learningJourney.findIndex((step) => step.to === current);
  return (
    <nav aria-label="Learning journey" className="flex flex-wrap items-center gap-x-4 gap-y-3">
      {learningJourney.map((step, index) => (
        <Link key={step.to} to={step.to} aria-current={step.to === current ? "step" : undefined}
          className={cn("flex items-center gap-2 text-sm", step.to === current ? "text-accent" : "text-muted-foreground hover:text-foreground")}>
          <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs", step.to === current ? "border-accent bg-accent/10" : "border-border")}>
            {index < active ? <Check className="size-3" /> : index + 1}
          </span>
          {step.label}
          {index < learningJourney.length - 1 && <ChevronRight className="ml-1 size-3 text-muted-foreground" />}
        </Link>
      ))}
    </nav>
  );
}