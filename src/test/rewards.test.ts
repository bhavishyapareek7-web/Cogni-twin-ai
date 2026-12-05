import { describe, expect, it } from "vitest";
import { computeRewardState, nextStreak } from "@/lib/rewards";

const now = new Date("2026-12-05T12:00:00Z");
describe("reward effects", () => {
  it("golden glow lasts a week", () => {
    expect(computeRewardState([{ rewardId: "avatar-glow", createdAt: "2026-12-01T12:00:00Z", consumedAt: null }], now).avatarGlowUntil).not.toBeNull();
    expect(computeRewardState([{ rewardId: "avatar-glow", createdAt: "2026-11-27T12:00:00Z", consumedAt: null }], now).avatarGlowUntil).toBeNull();
  });
  it("nebula theme is permanent", () => {
    expect(computeRewardState([{ rewardId: "theme-nebula", createdAt: "2025-01-01T00:00:00Z", consumedAt: null }], now).nebulaTheme).toBe(true);
  });
  it("counts only unused mock test passes and shields", () => {
    const s = computeRewardState([
      { rewardId: "mock-test-pass", createdAt: "2026-12-01T00:00:00Z", consumedAt: null },
      { rewardId: "mock-test-pass", createdAt: "2026-12-01T00:00:00Z", consumedAt: "2026-12-02T00:00:00Z" },
      { rewardId: "streak-shield", createdAt: "2026-12-01T00:00:00Z", consumedAt: null },
    ], now);
    expect(s.mockTestPasses).toBe(1);
    expect(s.streakShields).toBe(1);
  });
  it("shield saves a streak after one missed day only", () => {
    expect(nextStreak("2026-12-03", "2026-12-05", 9, 1)).toEqual({ streak: 10, usedShield: true });
    expect(nextStreak("2026-12-03", "2026-12-05", 9, 0)).toEqual({ streak: 1, usedShield: false });
    expect(nextStreak("2026-12-01", "2026-12-05", 9, 1)).toEqual({ streak: 1, usedShield: false });
    expect(nextStreak("2026-12-04", "2026-12-05", 9, 0)).toEqual({ streak: 10, usedShield: false });
  });
});
