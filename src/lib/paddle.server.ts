import { createHmac, timingSafeEqual } from "crypto";
import { ACCESS_DAYS, TIERS, type Tier } from "@/lib/billing.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_paddle_sandbox";
export const PADDLE_MODE = "sandbox";
export const PADDLE_PRICES: Record<Tier, string> = {
  student: "pri_01m9azz3jxgn0htjy9tcx6emmq",
  organization: "pri_01m9azz42bskqm44xt49dw92eh",
};

type PaddleTransaction = {
  id: string;
  status: string;
  currency_code: string;
  custom_data?: { orderId?: string; tier?: string } | null;
  items?: Array<{ price?: { id?: string } }>;
  details?: { totals?: { total?: string } };
  checkout?: { url?: string | null } | null;
};

export function paddleEnv() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_PADDLE_SANDBOX_API_KEY"];
  if (!lovableKey || !connectionKey) throw new Error("Paddle is not connected");
  return { lovableKey, connectionKey };
}

async function paddle<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { lovableKey, connectionKey } = paddleEnv();
  const res = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`Paddle ${path} failed [${res.status}]: ${text}`);
    let detail = text;
    try {
      const parsed = JSON.parse(text);
      detail = parsed?.error?.detail ?? parsed?.error?.errors?.[0]?.detail ?? text;
    } catch {}
    throw new Error(`Paddle [${res.status}]: ${detail}`);
  }
  return JSON.parse(text) as T;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export function paddleTransactionIsPaid(
  transaction: PaddleTransaction,
  expected: { orderId: string; tier: Tier; amountPaise: number },
) {
  return transaction.status === "completed"
    && transaction.currency_code === "INR"
    && transaction.custom_data?.orderId === expected.orderId
    && transaction.custom_data?.tier === expected.tier
    && transaction.details?.totals?.total === String(expected.amountPaise)
    && transaction.items?.some((item) => item.price?.id === PADDLE_PRICES[expected.tier]) === true;
}

export async function createPaddleCheckout(userId: string, tier: Tier) {
  const db = await admin();
  const amount = TIERS[tier].amountPaise;
  const { data: existing } = await db.from("billing_orders").select("id, paddle_transaction_id")
    .eq("user_id", userId).eq("tier", tier).eq("mode", PADDLE_MODE).eq("amount_paise", amount)
    .eq("status", "pending").not("paddle_transaction_id", "is", null)
    .gte("created_at", new Date(Date.now() - 6 * 3600_000).toISOString()).limit(1).maybeSingle();
  if (existing?.paddle_transaction_id) {
    const response = await paddle<{ data: PaddleTransaction }>(`transactions/${existing.paddle_transaction_id}`);
    if (response.data.checkout?.url && !["canceled", "completed", "billed"].includes(response.data.status)) {
      return { transactionId: response.data.id, checkoutUrl: response.data.checkout.url, amount, mode: PADDLE_MODE };
    }
  }

  const { data: row, error: insertError } = await db.from("billing_orders")
    .insert({ user_id: userId, tier, mode: PADDLE_MODE, amount_paise: amount }).select("id").single();
  if (insertError || !row) throw new Error(insertError?.message ?? "Could not create the payment order");
  const response = await paddle<{ data: PaddleTransaction }>("transactions", {
    method: "POST",
    body: {
      items: [{ price_id: PADDLE_PRICES[tier], quantity: 1 }],
      collection_mode: "automatic",
      custom_data: { orderId: row.id, tier },
    },
  });
  const transaction = response.data;
  if (!transaction.id || !transaction.checkout?.url) throw new Error("Paddle did not return a checkout address");
  const { error: updateError } = await db.from("billing_orders")
    .update({ paddle_transaction_id: transaction.id, updated_at: new Date().toISOString() }).eq("id", row.id);
  if (updateError) throw new Error(updateError.message);
  return { transactionId: transaction.id, checkoutUrl: transaction.checkout.url, amount, mode: PADDLE_MODE };
}

async function ensurePaddleAccess(row: { user_id: string; tier: string }, transactionId: string) {
  const db = await admin();
  const { data: existing, error: readError } = await db.from("subscriptions").select("id")
    .eq("user_id", row.user_id).eq("reason", "paddle").eq("note", transactionId).maybeSingle();
  if (readError) throw new Error(readError.message);
  if (existing) return;
  const now = new Date();
  const { data: current } = await db.from("subscriptions").select("expires_at")
    .eq("user_id", row.user_id).eq("status", "active").order("expires_at", { ascending: false }).limit(1).maybeSingle();
  const base = current?.expires_at && new Date(current.expires_at) > now ? new Date(current.expires_at) : now;
  const until = new Date(base.getTime() + ACCESS_DAYS * 86_400_000).toISOString();
  const { error } = await db.from("subscriptions").insert({
    user_id: row.user_id,
    plan: row.tier,
    status: "active",
    expires_at: until,
    reason: "paddle",
    note: transactionId,
  });
  if (error && error.code !== "23505") throw new Error(`Payment was verified, but access could not be saved: ${error.message}`);
}

export async function confirmPaddleOrder(transactionId: string) {
  const db = await admin();
  const { data: row, error: readError } = await db.from("billing_orders").select("*")
    .eq("paddle_transaction_id", transactionId).maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!row) return null;
  if (row.status !== "paid") {
    const response = await paddle<{ data: PaddleTransaction }>(`transactions/${transactionId}`);
    if (!paddleTransactionIsPaid(response.data, {
      orderId: row.id,
      tier: row.tier as Tier,
      amountPaise: row.amount_paise,
    })) return { status: "pending" as const };
    const { error: updateError } = await db.from("billing_orders")
      .update({ status: "paid", paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", row.id).eq("status", "pending");
    if (updateError) throw new Error(updateError.message);
  }
  await ensurePaddleAccess(row, transactionId);
  return { status: "paid" as const };
}

export function verifyPaddleSignature(rawBody: string, header: string, secret: string, now = Date.now()) {
  const parts = Object.fromEntries(header.split(";").map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? [part, ""] : [part.slice(0, index), part.slice(index + 1)];
  }));
  const timestamp = Number(parts["ts"]);
  const signature = parts["h1"] ?? "";
  if (!Number.isFinite(timestamp) || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  if (Math.abs(now - timestamp * 1000) > 5000) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}:${rawBody}`).digest("hex");
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
}
