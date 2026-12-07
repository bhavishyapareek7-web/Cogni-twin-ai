import { useEffect, useRef, useState } from "react";
import { Music2, Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// Original continuous ambient chords, synthesized locally; no third-party recordings.
const sounds = {
  calm: { name: "Quiet mind", notes: [130.81, 196, 261.63, 329.63] },
  breathe: { name: "Slow breath", notes: [146.83, 220, 293.66, 349.23] },
  rest: { name: "Evening rest", notes: [110, 164.81, 220, 261.63] },
} as const;
type Sound = keyof typeof sounds;
export function MeditationMusic() {
  const [sound, setSound] = useState<Sound>("calm");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(30);
  const context = useRef<AudioContext | null>(null);
  const gain = useRef<GainNode | null>(null);
  const stop = () => { const previous = context.current; context.current = null; gain.current = null; if (previous) void previous.close(); setPlaying(false); };
  useEffect(() => () => { if (context.current) void context.current.close(); }, []);
  useEffect(() => { if (gain.current && context.current) gain.current.gain.setTargetAtTime(volume / 100 * 0.15, context.current.currentTime, 0.3); }, [volume]);
  const play = async () => {
    try {
      const audio = new AudioContext(); context.current = audio;
      await audio.resume();
      const master = audio.createGain(); gain.current = master;
      master.gain.setValueAtTime(0, audio.currentTime);
      master.gain.linearRampToValueAtTime(volume / 100 * 0.15, audio.currentTime + 2);
      master.connect(audio.destination);
      sounds[sound].notes.forEach((frequency, index) => {
        const note = audio.createOscillator(); note.type = "sine"; note.frequency.value = frequency;
        const level = audio.createGain(); level.gain.value = 0.2;
        const sway = audio.createOscillator(); sway.frequency.value = 0.05 + index * 0.015;
        const depth = audio.createGain(); depth.gain.value = 0.07;
        sway.connect(depth); depth.connect(level.gain); note.connect(level); level.connect(master);
        note.start(); sway.start();
      });
      setPlaying(true);
    } catch { stop(); toast.error("Audio could not start. Please try again."); }
  };
  return <section className="mt-6 border-y border-border py-6">
    <h2 className="flex items-center gap-2 font-semibold"><Music2 className="size-5 text-accent" />Meditation music</h2>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <select aria-label="Meditation track" value={sound} onChange={(e) => { stop(); setSound(e.target.value as Sound); }} className="min-w-40 rounded-md border border-input bg-background p-2 text-sm">{(Object.keys(sounds) as Sound[]).map((key) => <option key={key} value={key}>{sounds[key].name}</option>)}</select>
      <Button variant="outline" onClick={() => playing ? stop() : void play()}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}{playing ? "Pause music" : "Play music"}</Button>
      <label className="flex items-center gap-2 text-sm">Volume<input aria-label="Music volume" type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-28 accent-accent" /></label>
    </div>
    <p className="mt-3 text-xs text-muted-foreground">{playing ? `Now playing · ${sounds[sound].name}` : "Original ambient soundscapes"}</p>
  </section>;
}