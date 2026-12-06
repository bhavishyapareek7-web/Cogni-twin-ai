import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const narrateLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ text: z.string().trim().min(1).max(2500) }).parse(input))
  .handler(async ({ data }) => {
    const { generateSpeech } = await import("@lovable.dev/ai-gateway");
    const result = await generateSpeech({
      model: "elevenlabs/eleven_v3",
      voice_id: "FrS6cKLB1wg4WYgPa9GW", // Wyatt: a calm, seasoned mentor.
      text: data.text,
      output_format: "mp3_44100_128",
      voice_settings: { stability: 0.5, speed: 0.95 },
    });
    const bytes = new Uint8Array(await (await result.blob()).arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { audio: btoa(binary), mimeType: "audio/mpeg" };
  });