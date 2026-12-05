/** Marks one unused reward of the given kind as used. Returns false when none is left. */
export async function consumeReward(userId: string, rewardId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("redemptions")
    .select("id")
    .eq("user_id", userId)
    .eq("reward_id", rewardId)
    .is("consumed_at", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data) return false;
  const { data: updated } = await supabaseAdmin
    .from("redemptions")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", data.id)
    .is("consumed_at", null)
    .select("id");
  return (updated ?? []).length > 0;
}

export async function countUnusedRewards(userId: string, rewardId: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count } = await supabaseAdmin
    .from("redemptions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("reward_id", rewardId)
    .is("consumed_at", null);
  return count ?? 0;
}
