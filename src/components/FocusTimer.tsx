import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Timer, Maximize, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { focusEnd, remainingSeconds, formatFocus } from "@/lib/focus-timer";

const Focus = createContext({ open: () => {}, seconds: 0, active: false });
export const useFocus = () => useContext(Focus);
export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  const [minutes, setMinutes] = useState(60);
  const [end, setEnd] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [away, setAway] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("edutwin-focus-end"));
      if (saved > Date.now()) { setEnd(saved); setSeconds(remainingSeconds(saved)); }
    } catch {}
  }, []);
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const left = remainingSeconds(end);
      setSeconds(left);
      if (left === 0) {
        setEnd(null);
        try { localStorage.removeItem("edutwin-focus-end"); } catch {}
        toast.success("Focus session complete. Time for a break!");
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    const visibility = () => { if (document.hidden) setAway((n) => n + 1); else tick(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { clearInterval(interval); document.removeEventListener("visibilitychange", visibility); };
  }, [end]);
  const start = async () => {
    try {
      const deadline = focusEnd(minutes);
      setEnd(deadline); setSeconds(remainingSeconds(deadline)); setAway(0);
      try { localStorage.setItem("edutwin-focus-end", String(deadline)); } catch {}
      if (fullscreen) {
        try { await document.documentElement.requestFullscreen(); }
        catch { toast.info("Fullscreen is unavailable here. Your timer is still running."); }
      }
      setOpened(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not start timer"); }
  };
  const stop = () => {
    setEnd(null); setSeconds(0);
    try { localStorage.removeItem("edutwin-focus-end"); } catch {}
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
  return <Focus.Provider value={{ open: () => setOpened(true), seconds, active: end !== null }}>
    {children}
    <Dialog open={opened} onOpenChange={setOpened}>
      <DialogContent className="max-w-md"><DialogHeader><DialogTitle>Study focus timer</DialogTitle><DialogDescription>Stay with your studies. Other apps cannot be blocked by a website; use your phone’s Focus mode or app restrictions for device-wide blocking.</DialogDescription></DialogHeader>
        {end ? <div className="space-y-4 text-center"><p className="font-mono text-4xl tabular-nums" role="timer">{formatFocus(seconds)}</p><p className="text-sm text-muted-foreground">{away} switches away this session</p><Button variant="outline" onClick={stop}><Square className="size-4" />End session</Button></div> : <div className="space-y-5">
          <label className="flex items-center justify-between gap-4 text-sm">Duration (minutes)<input aria-label="Focus duration in minutes" type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-24 rounded-md border border-input bg-background p-2 text-foreground" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fullscreen} onChange={(e) => setFullscreen(e.target.checked)} /><Maximize className="size-4" />Fullscreen focus</label>
          <Button className="w-full" onClick={() => void start()}><Timer className="size-4" />Start focus session</Button>
        </div>}
      </DialogContent>
    </Dialog>
  </Focus.Provider>;
}