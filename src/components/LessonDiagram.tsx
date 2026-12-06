import { useEffect, useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateLessonDiagram } from "@/lib/lesson.functions";

export function LessonDiagram({ topic, title, bullets, caption, source }: {
  topic: string; title: string; bullets: string[]; caption: string; source?: string | undefined;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState(false);
  const [generated, setGenerated] = useState<string | null>(null);
  const generate = useServerFn(generateLessonDiagram);
  const mutation = useMutation({
    mutationFn: () => generate({ data: { topic, title, bullets } }),
    onSuccess: (result) => setGenerated(result.diagram),
  });
  useEffect(() => { setGenerated(null); }, [source, topic, title]);
  const diagram = generated ?? source;
  useEffect(() => {
    let active = true;
    setSvg(""); setError(false);
    if (!diagram) return;
    void (async () => {
      try {
        const [{ default: mermaid }, { default: purifier }] = await Promise.all([import("mermaid"), import("dompurify")]);
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", htmlLabels: false, suppressErrorRendering: true, flowchart: { htmlLabels: false, useMaxWidth: true }, themeVariables: { fontFamily: "sans-serif" } });
        const result = await mermaid.render(`lesson${id}`, diagram);
        if (active) setSvg(purifier.sanitize(result.svg, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ["foreignObject", "a"] }));
      } catch { if (active) setError(true); }
    })();
    return () => { active = false; };
  }, [diagram, id]);
  return <figure className="mt-5 overflow-hidden rounded-lg border border-border bg-background p-3">
    {svg ? <div role="img" aria-label={caption || title} className="lesson-diagram min-h-56 overflow-x-auto" dangerouslySetInnerHTML={{ __html: svg }} /> :
      <div className="grid min-h-56 place-items-center text-center">
        {diagram && !error ? <Loader2 aria-label="Drawing diagram" className="size-5 animate-spin text-accent" /> : <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{error ? "This diagram could not be drawn." : "No diagram saved with this lesson."}</p>
          <Button variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate()}><RefreshCw className={mutation.isPending ? "size-4 animate-spin" : "size-4"} />{mutation.isPending ? "Drawing…" : "Generate diagram"}</Button>
          {mutation.isError && <p className="text-sm text-weak">{mutation.error.message}</p>}
        </div>}
      </div>}
    <figcaption className="mt-3 text-center text-xs text-muted-foreground">{caption}</figcaption>
  </figure>;
}