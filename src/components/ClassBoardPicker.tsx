import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getTwin, updateClassBoard } from "@/lib/twin.functions";

export const CLASSES = ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "Dropper", "College"];
export const BOARDS = ["CBSE", "ICSE", "State Board", "IB", "IGCSE", "NIOS"];

export function ClassBoardPicker() {
  const qc = useQueryClient();
  const load = useServerFn(getTwin);
  const save = useServerFn(updateClassBoard);
  const twin = useQuery({ queryKey: ["twin"], queryFn: () => load({}) });
  const p = twin.data?.profile;
  const [grade, setGrade] = useState("");
  const [board, setBoard] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => { setGrade(p?.grade ?? ""); setBoard(p?.board ?? ""); }, [p?.grade, p?.board]);
  const m = useMutation({
    mutationFn: () => save({ data: { grade, board } }),
    onSuccess: async () => { setOpen(false); toast.success(`Content now matches ${grade} · ${board}`); await qc.invalidateQueries(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const select = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button size="sm" variant="outline" aria-label="Class and board">
        <GraduationCap className="size-4" />
        <span className="hidden max-w-40 truncate sm:inline">{p?.grade && p?.board ? `${p.grade} · ${p.board}` : "Set class & board"}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-72 space-y-3">
      <p className="text-sm font-semibold">Your class and board</p>
      <p className="text-xs text-muted-foreground">Lessons, tests, doubts and revision follow this syllabus.</p>
      <label className="block space-y-1 text-sm">Class
        <select className={select} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Choose class</option>
          {[...new Set([...CLASSES, ...(p?.grade ? [p.grade] : [])])].map((c) => <option key={c}>{c}</option>)}
        </select></label>
      <label className="block space-y-1 text-sm">Board
        <select className={select} value={board} onChange={(e) => setBoard(e.target.value)}>
          <option value="">Choose board</option>
          {[...new Set([...BOARDS, ...(p?.board ? [p.board] : [])])].map((c) => <option key={c}>{c}</option>)}
        </select></label>
      <Button className="w-full" disabled={!grade || !board || m.isPending} onClick={() => m.mutate()}>Save</Button>
    </PopoverContent>
  </Popover>;
}
