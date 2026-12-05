/** Client-safe rules for what each purchased reward unlocks. */
export type RedemptionRow = { rewardId: string; createdAt: string; consumedAt: string | null };

export const AVATAR_GLOW_DAYS = 7;
export const FREE_TEST_MAX = 15;
export const PASS_TEST_MAX = 30;

export type RewardState = {
  avatarGlowUntil: string | null;
  nebulaTheme: boolean;
  mockTestPasses: number;
  streakShields: number;
};

export function computeRewardState(rows: RedemptionRow[], now = new Date()): RewardState {
  let glowUntil: number | null = null;
  for (const r of rows) {
    if (r.rewardId !== "avatar-glow") continue;
    const end = new Date(r.createdAt).getTime() + AVATAR_GLOW_DAYS * 86400000;
    if (end > now.getTime() && (glowUntil === null || end > glowUntil)) glowUntil = end;
  }
  const unused = (id: string) => rows.filter((r) => r.rewardId === id && !r.consumedAt).length;
  return {
    avatarGlowUntil: glowUntil ? new Date(glowUntil).toISOString() : null,
    nebulaTheme: rows.some((r) => r.rewardId === "theme-nebula"),
    mockTestPasses: unused("mock-test-pass"),
    streakShields: unused("streak-shield"),
  };
}

/** Streak update for today's activity; a shield saves the streak after exactly one missed day. */
export function nextStreak(
  lastActive: string | null,
  today: string,
  current: number,
  shields: number,
): { streak: number; usedShield: boolean } {
  if (lastActive === today) return { streak: Math.max(current, 1), usedShield: false };
  const days = lastActive
    ? Math.round((Date.parse(today) - Date.parse(lastActive)) / 86400000)
    : Infinity;
  if (days === 1) return { streak: current + 1, usedShield: false };
  if (days === 2 && shields > 0 && current > 0) return { streak: current + 1, usedShield: true };
  return { streak: 1, usedShield: false };
}
