export function focusEnd(minutes: number, now = Date.now()) {
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) throw new Error("Choose 1–240 minutes.");
  return now + minutes * 60_000;
}
export function remainingSeconds(end: number, now = Date.now()) {
  return Math.max(0, Math.ceil((end - now) / 1000));
}
export function formatFocus(seconds: number) {
  return `${Math.floor(seconds / 3600).toString().padStart(2, "0")}:${Math.floor(seconds / 60 % 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}