const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const VERTEX_API_BASE = "https://aiplatform.googleapis.com/v1/publishers/google/models";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function chat(messages: ChatMessage[], model = "gemini-3.5-flash-lite") {
const key = process.env["GEMINI_API_KEY"];
if (!key) throw new Error("AI is not configured yet.");
const geminiModel = model.replace(/^google\//, "");
const normalizedModel = /^gemini-2\./.test(geminiModel) ? "gemini-3.5-flash-lite" : geminiModel;
  const systemText = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
const contents = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
const payload = JSON.stringify({ ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}), contents });
const studioModels = Array.from(new Set([normalizedModel, "gemini-3.5-flash-lite", "gemini-3.5-flash"]));
  const errors: string[] = [];
let res!: Response;
for (const m of studioModels) {
 res = await fetch(`${GEMINI_API_BASE}/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
if (res.ok) break;
const errText = (await res.text().catch(() => "")).trim().slice(0, 400);
errors.push(`AI Studio ${res.status}: ${errText}`);
if (res.status !== 404) break;
}
if (!res.ok) {
const vertexModels = Array.from(new Set([geminiModel, "gemini-2.5-flash-lite", "gemini-2.0-flash"]));
for (const candidateModel of vertexModels) {
res = await fetch(`${VERTEX_API_BASE}/${encodeURIComponent(candidateModel)}:generateContent?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload });
if (res.ok) break;
const vErrText = (await res.text().catch(() => "")).trim().slice(0, 400);
errors.push(`Vertex(${candidateModel}) ${res.status}: ${vErrText}`);
if (res.status !== 404) break;
}
}
if (!res.ok) {
console.error("[AI] chat failed:", errors.join(" | ")); if (res.status === 429) throw new Error(`Rate limit reached — try again in a moment. (${errors.join(" | ")})`);
if (res.status === 402) throw new Error(`AI credits exhausted for this workspace. (${errors.join(" | ")})`);
throw new Error(`AI request failed (${res.status}): ${errors.join(" | ")}`);
}
const body = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
return body.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

export function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const objStart = cleaned.indexOf("{");
  const arrStart = cleaned.indexOf("[");
  const useArray = arrStart >= 0 && (objStart < 0 || arrStart < objStart);
  const start = useArray ? arrStart : objStart;
  const end = useArray ? cleaned.lastIndexOf("]") : cleaned.lastIndexOf("}");
  return JSON.parse(start >= 0 ? cleaned.slice(start, end + 1) : cleaned);
}

/** Short natural-language description of the learner, injected into every prompt. */
export function twinContext(p: Record<string, unknown> | null): string {
  if (!p) return "No learner profile yet; assume a motivated general student.";
  const list = (v: unknown) => (Array.isArray(v) && v.length ? v.join(", ") : "unspecified");
  return [
    `Name: ${p["display_name"] ?? "learner"}`,
    `Grade/class: ${p["grade"] ?? "unspecified"} (${p["board"] ?? "board unspecified"})`,
    `Target exams: ${list(p["target_exams"])}`,
    `Subjects: ${list(p["subjects"])}`,
    `Weak: ${list(p["weak_subjects"])}. Strong: ${list(p["strong_subjects"])}`,
    `Learning style: ${p["learning_style"] ?? "mixed"}; explanations: ${p["explanation_style"] ?? "balanced"}`,
    `Language: ${p["language"] ?? "English"}; daily study hours: ${p["daily_hours"] ?? 2}`,
    `Goal: ${p["learning_goal"] ?? "improve steadily"}; exam date: ${p["exam_date"] ?? "not set"}`,
    p["grade"] || p["board"]
      ? `STRICT RULE: every explanation, question, example and difficulty must follow the ${p["board"] ?? ""} syllabus for ${p["grade"] ?? "this class"} only. Do not use concepts beyond this class; if a request is outside the syllabus, say so briefly and adapt it to this class level.`
      : "",
  ].filter(Boolean).join("\n");
}

/** SM-2-lite scheduling for spaced repetition. */
export function schedule(
  quality: 0 | 1 | 2,
  ease: number,
  intervalDays: number,
): { ease: number; intervalDays: number; dueOn: string } {
  let nextEase = ease;
  let next = intervalDays;
  if (quality === 0) {
    nextEase = Math.max(1.3, ease - 0.2);
    next = 1;
  } else if (quality === 1) {
    next = Math.max(1, Math.round(intervalDays * 1.3));
  } else {
    nextEase = Math.min(3.2, ease + 0.1);
    next = Math.max(2, Math.round(intervalDays * nextEase));
  }
  const due = new Date();
  due.setDate(due.getDate() + next);
  return { ease: nextEase, intervalDays: next, dueOn: due.toISOString().slice(0, 10) };
}
