import { getRewardState } from "@/lib/points.functions";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Presentation,
  Dna,
  LogOut,
  Loader2,
  Lightbulb,
  Layers,
  Target,
  CalendarDays,
  Crown,
  ShieldCheck,
  BookOpen,
  BarChart3,
  Gift,
  GraduationCap,
  Heart,
  HeartHandshake,
  CreditCard,
  Sun,
  Moon,
  Timer,
} from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getAccess } from "@/lib/entitlements.functions";
import { useStudyReminders } from "@/hooks/use-study-reminders";
import { Button } from "@/components/ui/button";
import { ClassBoardPicker } from "@/components/ClassBoardPicker";
import { LearningJourney } from "@/components/LearningJourney";
import { learningJourney } from "@/lib/learning-journey";
import { cn } from "@/lib/utils";
import { useAppearance } from "@/components/AppearanceProvider";
import { useFocus } from "@/components/FocusTimer";
import { formatFocus } from "@/lib/focus-timer";
import logoAsset from "@/assets/edutwin-logo.png.asset.json";
import signedInLogoAsset from "@/assets/edutwin-logo-signed-in.png.asset.json";


const nav = [
  { to: "/classroom", label: "Classroom", icon: Presentation, premium: false },
  { to: "/dashboard", label: "Twin", icon: LayoutDashboard, premium: false },
  { to: "/genome", label: "Knowledge DNA", icon: Dna, premium: false },
  { to: "/doubts", label: "Doubts", icon: Lightbulb, premium: false },
  { to: "/revise", label: "Revise", icon: Layers, premium: false },
  { to: "/tests", label: "Tests", icon: Target, premium: false },
  { to: "/planner", label: "Planner", icon: CalendarDays, premium: false },
  { to: "/rewards", label: "Rewards", icon: Gift, premium: false },
  { to: "/parent", label: "Parent", icon: Heart, premium: false, role: "parent" },
  { to: "/teacher", label: "Teacher", icon: GraduationCap, premium: false, role: "teacher" },
  { to: "/wellbeing", label: "Wellbeing", icon: HeartHandshake, premium: false },
  { to: "/companion", label: "Book", icon: BookOpen, premium: true },
  { to: "/insights", label: "Insights", icon: BarChart3, premium: true },
  { to: "/premium", label: "Premium", icon: Crown, premium: false },
  { to: "/payments", label: "Payments", icon: CreditCard, premium: false },
] as const;



export function AppShell({ children }: { children: ReactNode }) {
  const { light, toggle } = useAppearance();
  const focus = useFocus();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user,
    staleTime: 30_000,
  });

  const loadAccess = useServerFn(getAccess);
  const { data: access } = useQuery({
    queryKey: ["access"],
    queryFn: () => loadAccess({}),
    enabled: !!user,
    staleTime: 60_000,
  });


  const loadRewards = useServerFn(getRewardState);
  const { data: rewardState } = useQuery({
    queryKey: ["reward-state"],
    queryFn: () => loadRewards({}),
    enabled: !!user,
    staleTime: 60_000,
  });

  useStudyReminders(!!user);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className={cn("min-h-screen bg-background text-foreground", rewardState?.nebulaTheme && !light && "theme-nebula")}>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            {user ? (
              <img
                src={signedInLogoAsset.url}
                alt="EduTwin AI"
                className="h-10 w-auto shrink-0 rounded-lg object-contain"
              />
            ) : (
              <>
                <img
                  src={logoAsset.url}
                  alt="EduTwin AI"
                  className="size-9 shrink-0 rounded-xl object-contain"
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-lg font-semibold tracking-tight leading-none">
                    Edu<span className="text-gradient">Twin</span> AI
                  </span>
                  <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
                    Learning That Learns You
                  </span>
                </div>
              </>
            )}
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="icon" variant="ghost" title={light ? "Switch to dark mode" : "Switch to light mode"} aria-label={light ? "Switch to dark mode" : "Switch to light mode"} onClick={toggle}>{light ? <Moon className="size-4" /> : <Sun className="size-4" />}</Button>
            {user && <Button size="sm" variant="outline" title="Study focus timer" aria-label="Study focus timer" onClick={focus.open}><Timer className="size-4" /><span className="hidden sm:inline tabular-nums">{focus.active ? formatFocus(focus.seconds) : "Focus"}</span></Button>}
            {!user && <Button asChild variant="ghost" size="sm"><Link to="/pricing">Plans</Link></Button>}
            {user && <nav aria-label="Main navigation" className="absolute inset-x-0 top-full flex items-center gap-1 overflow-x-auto border-b border-border bg-background px-4 py-2">
              {nav.map((item) => {
                if (item.premium && !(access?.premium || access?.isAdmin)) return null;
                if (
                  "role" in item &&
                  !(access?.roles.includes(item.role) || access?.isAdmin)
                )
                  return null;
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                      "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors",
                      active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <item.icon className="size-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {access?.isAdmin && (
                <Link
                  to="/admin"
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors",
                    pathname === "/admin"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  <ShieldCheck className="size-4" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              )}
            </nav>}
            {isLoading ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            ) : user ? (
              <>
              <ClassBoardPicker />
              <Button
                size="sm"
                variant="outline"
                onClick={signOut}
                className="ml-1"
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
                <span className="ml-1 hidden sm:inline">Sign out</span>
              </Button>
              </>
            ) : (
              <Button size="sm" className="ml-1 bg-neural" asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className={user ? "pt-14" : ""}>
        {user && learningJourney.some((step) => step.to === pathname) && <div className="mx-auto max-w-7xl border-b border-border px-4 py-4 sm:px-6"><LearningJourney current={pathname} /></div>}
        {children}
      </main>
    </div>
  );
}
