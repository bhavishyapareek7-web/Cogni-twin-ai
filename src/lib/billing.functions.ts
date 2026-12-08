import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getPaymentConfiguration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const p = await import("@/lib/paddle.server");
    let connected = false;
    try { p.paddleEnv(); connected = true; } catch {}
    return { connected, mode: p.PADDLE_MODE };
  });

export const getBilling = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [orders, access] = await Promise.all([
      context.supabase.from("billing_orders").select("tier, status, amount_paise, razorpay_order_id, paddle_transaction_id, paid_at, created_at")
        .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10),
      context.supabase.from("subscriptions").select("plan, expires_at").eq("user_id", context.userId)
        .eq("status", "active").order("expires_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const until = access.data?.expires_at && new Date(access.data.expires_at) > new Date() ? access.data.expires_at : null;
    return { orders: orders.data ?? [], activePlan: until ? access.data!.plan : null, activeUntil: until };
  });

export const startPaddleCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { tier: string }) => z.object({ tier: z.enum(["student", "organization"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const { createPaddleCheckout } = await import("@/lib/paddle.server");
    return createPaddleCheckout(context.userId, data.tier);
  });

export const confirmPaddlePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { transactionId: string }) => z.object({ transactionId: z.string().regex(/^txn_[a-z0-9]{26}$/) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("billing_orders").select("id")
      .eq("user_id", context.userId).eq("paddle_transaction_id", data.transactionId).maybeSingle();
    if (!own) throw new Error("Payment not found");
    const { confirmPaddleOrder } = await import("@/lib/paddle.server");
    return confirmPaddleOrder(data.transactionId);
  });

export const startOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { tier: string }) => z.object({ tier: z.enum(["student", "organization"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const b = await import("@/lib/billing.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { keyId, mode } = b.razorpayEnv();
    const amount = b.TIERS[data.tier].amountPaise;
    const { data: existing } = await db.from("billing_orders").select("razorpay_order_id")
      .eq("user_id", context.userId).eq("tier", data.tier).eq("mode", mode).eq("amount_paise", amount)
      .eq("status", "pending").not("razorpay_order_id", "is", null)
      .gte("created_at", new Date(Date.now() - 6 * 3600_000).toISOString()).limit(1).maybeSingle();
    if (existing?.razorpay_order_id) return { orderId: existing.razorpay_order_id, amount, keyId };
    const { data: row, error } = await db.from("billing_orders")
      .insert({ user_id: context.userId, tier: data.tier, mode, amount_paise: amount }).select("id").single();
    if (error) throw new Error(error.message);
    const order = await b.razorpay("orders", { method: "POST",
      body: { amount, currency: "INR", receipt: row.id.slice(0, 36), notes: { orderId: row.id, tier: data.tier } } });
    await db.from("billing_orders").update({ razorpay_order_id: order.id }).eq("id", row.id);
    return { orderId: order.id as string, amount, keyId };
  });

export const confirmPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { orderId: string }) => z.object({ orderId: z.string().min(5).max(64) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("billing_orders").select("id")
      .eq("user_id", context.userId).eq("razorpay_order_id", data.orderId).maybeSingle();
    if (!own) throw new Error("Payment not found");
    const { confirmOrder } = await import("@/lib/billing.server");
    return confirmOrder(data.orderId);
  });

export const getTrialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("billing_trials").select("user_id").eq("user_id", context.userId).maybeSingle();
    return { eligible: !data };
  });

export const startTrial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { TRIAL_DAYS } = await import("@/lib/billing.server");
    const { data: used } = await db.from("billing_trials").upsert({ user_id: context.userId }, { onConflict: "user_id", ignoreDuplicates: true }).select("user_id");
    if (!used?.length) throw new Error("Your free trial has already been used.");
    const until = new Date(Date.now() + TRIAL_DAYS * 86_400_000).toISOString();
    await db.from("subscriptions").insert({ user_id: context.userId, plan: "student", status: "active", expires_at: until, reason: "trial", note: "7-day free trial" });
    return { until };
  });
