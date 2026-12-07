import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "@/lib/access.server";
import {
  normalizeUpiReference,
  PLATFORM_PAYMENT_ROLES,
  UPI_TIERS,
  upiAccessExpiry,
} from "@/lib/upi-payment";

const referenceSchema = z.string().trim().regex(/^[A-Za-z0-9]{6,64}$/, "Enter the 6–64 character UPI transaction ID or UTR.");

export const submitUpiPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tier: string; reference: string; note?: string }) =>
    z.object({
      tier: z.enum(["student", "organization"]),
      reference: referenceSchema,
      note: z.string().trim().max(200).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const upiReference = normalizeUpiReference(data.reference);
    const { error, data: row } = await context.supabase.from("upi_payment_submissions").insert({
      user_id: context.userId,
      tier: data.tier,
      amount_paise: UPI_TIERS[data.tier].amountPaise,
      upi_reference: upiReference,
      payer_note: data.note || null,
      status: "pending",
    }).select("id, status, created_at").single();
    if (error) {
      if (error.code === "23505") throw new Error("This UPI reference has already been submitted.");
      throw new Error(error.message);
    }
    return row;
  });

export const getUpiPayments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("upi_payment_submissions")
      .select("id, tier, amount_paise, upi_reference, status, rejection_reason, created_at, reviewed_at")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(20);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminGetUpiPayments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminRole(context.supabase, context.userId, [...PLATFORM_PAYMENT_ROLES]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: submissions, error }, { data: authUsers }] = await Promise.all([
      supabaseAdmin.from("upi_payment_submissions").select("*")
        .order("created_at", { ascending: false }).limit(100),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 }),
    ]);
    if (error) throw new Error(error.message);
    const userIds = [...new Set((submissions ?? []).map((row) => row.user_id))];
    const { data: profiles } = userIds.length
      ? await supabaseAdmin.from("profiles").select("id, display_name").in("id", userIds)
      : { data: [] };
    const emails = new Map((authUsers?.users ?? []).map((user) => [user.id, user.email ?? ""]));
    const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.display_name]));
    return (submissions ?? []).map((row) => ({
      ...row,
      email: emails.get(row.user_id) ?? "Unknown account",
      displayName: names.get(row.user_id) ?? null,
    }));
  });

export const adminReviewUpiPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { submissionId: string; decision: string; reason?: string }) =>
    z.object({
      submissionId: z.string().uuid(),
      decision: z.enum(["approved", "rejected"]),
      reason: z.string().trim().max(200).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdminRole(context.supabase, context.userId, [...PLATFORM_PAYMENT_ROLES]);
    if (data.decision === "rejected" && !data.reason) {
      throw new Error("Give the student a reason for rejection.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: payment, error: readError } = await supabaseAdmin
      .from("upi_payment_submissions").select("*").eq("id", data.submissionId).maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!payment) throw new Error("UPI payment request not found.");
    if (payment.status !== "pending") return { status: payment.status, until: null };

    const now = new Date();
    const { data: reviewed, error: reviewError } = await supabaseAdmin
      .from("upi_payment_submissions")
      .update({
        status: data.decision,
        rejection_reason: data.decision === "rejected" ? data.reason! : null,
        reviewed_by: context.userId,
        reviewed_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("id", payment.id).eq("status", "pending").select("id").maybeSingle();
    if (reviewError) throw new Error(reviewError.message);
    if (!reviewed) return { status: "pending" as const, until: null };

    let until: string | null = null;
    if (data.decision === "approved") {
      const { data: current } = await supabaseAdmin.from("subscriptions").select("expires_at")
        .eq("user_id", payment.user_id).eq("status", "active")
        .order("expires_at", { ascending: false }).limit(1).maybeSingle();
      until = upiAccessExpiry(current?.expires_at ?? null, now);
      const { error: accessError } = await supabaseAdmin.from("subscriptions").insert({
        user_id: payment.user_id,
        plan: payment.tier,
        status: "active",
        expires_at: until,
        granted_by: context.userId,
        reason: "upi",
        note: payment.id,
      });
      if (accessError) {
        await supabaseAdmin.from("upi_payment_submissions").update({
          status: "pending", reviewed_by: null, reviewed_at: null, rejection_reason: null,
        }).eq("id", payment.id).eq("status", "approved");
        throw new Error("Could not grant access. The request is still pending; please retry.");
      }
    }

    await supabaseAdmin.from("audit_logs").insert({
      admin_id: context.userId,
      action: data.decision === "approved" ? "upi_payment_approved" : "upi_payment_rejected",
      target_user_id: payment.user_id,
      metadata: { submissionId: payment.id, tier: payment.tier, amountPaise: payment.amount_paise },
    });
    return { status: data.decision, until };
  });
