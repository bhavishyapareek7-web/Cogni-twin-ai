import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const eventSchema = z.object({
  event_type: z.string().max(100),
  data: z.object({ id: z.string().max(100) }),
});

export const Route = createFileRoute("/api/public/paddle-webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["PADDLE_WEBHOOK_SECRET"];
        if (!secret) return new Response("Webhook is not configured", { status: 503 });
        const rawBody = await request.text();
        const signature = request.headers.get("Paddle-Signature") ?? "";
        const { verifyPaddleSignature } = await import("@/lib/paddle.server");
        if (!verifyPaddleSignature(rawBody, signature, secret)) {
          return new Response("Invalid signature", { status: 401 });
        }
        let event: z.infer<typeof eventSchema>;
        try {
          event = eventSchema.parse(JSON.parse(rawBody));
        } catch {
          return new Response("Invalid event", { status: 400 });
        }
        if (event.event_type !== "transaction.completed") return new Response("ok");
        try {
          const { confirmPaddleOrder } = await import("@/lib/paddle.server");
          await confirmPaddleOrder(event.data.id);
          return new Response("ok");
        } catch (error) {
          console.error("Paddle webhook", error);
          return new Response("retry", { status: 500 });
        }
      },
    },
  },
});
