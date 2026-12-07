export const UPI_QR_PATH = "/upi-qr.png";
// Flipped on only after the owner-supplied QR image is present in public/.
export const UPI_QR_AVAILABLE = false;

export const UPI_ACCESS_DAYS = 30;
export const UPI_TIERS = {
  student: { amountPaise: 5000, label: "Student" },
  organization: { amountPaise: 100000, label: "Organisation" },
} as const;
export type UpiTier = keyof typeof UPI_TIERS;

export const PLATFORM_PAYMENT_ROLES = ["super_admin", "admin", "support_admin"] as const;

export function hasPlatformPaymentAccess(roles: string[]): boolean {
  return roles.some((role) => (PLATFORM_PAYMENT_ROLES as readonly string[]).includes(role));
}

export function normalizeUpiReference(value: string): string {
  return value.trim().toUpperCase();
}

export function upiAccessExpiry(currentExpiry: string | null, now = new Date()): string {
  const current = currentExpiry ? new Date(currentExpiry) : null;
  const base = current && !Number.isNaN(current.getTime()) && current > now ? current : now;
  return new Date(base.getTime() + UPI_ACCESS_DAYS * 86_400_000).toISOString();
}
