import { describe, expect, it } from "vitest";
import {
  hasPlatformPaymentAccess,
  normalizeUpiReference,
  UPI_ACCESS_DAYS,
  UPI_TIERS,
  upiAccessExpiry,
} from "./upi-payment";

describe("manual UPI payment rules", () => {
  it("keeps Student at ₹50 and Organisation at ₹1,000", () => {
    expect(UPI_TIERS.student.amountPaise).toBe(5000);
    expect(UPI_TIERS.organization.amountPaise).toBe(100000);
  });

  it("grants exactly 30 days from payment approval", () => {
    expect(UPI_ACCESS_DAYS).toBe(30);
    expect(upiAccessExpiry(null, new Date("2026-12-07T00:00:00Z"))).toBe("2027-01-06T00:00:00Z");
  });

  it("extends existing access instead of shortening it", () => {
    expect(upiAccessExpiry("2026-12-20T00:00:00Z", new Date("2026-12-07T00:00:00Z"))).toBe("2027-01-19T00:00:00Z");
  });

  it("normalizes references for duplicate detection", () => {
    expect(normalizeUpiReference("  abc123xyz  ")).toBe("ABC123XYZ");
  });

  it("allows only platform payment admins to review payments", () => {
    expect(hasPlatformPaymentAccess(["super_admin"])).toBe(true);
    expect(hasPlatformPaymentAccess(["admin"])).toBe(true);
    expect(hasPlatformPaymentAccess(["support_admin"])).toBe(true);
    expect(hasPlatformPaymentAccess(["org_admin"])).toBe(false);
    expect(hasPlatformPaymentAccess(["teacher"])).toBe(false);
  });
});
