export const PLATFORM_REPORT_ROLES = ["super_admin", "admin", "support_admin"] as const;

export function hasPlatformReportAccess(roles: string[]): boolean {
  return roles.some((role) =>
    (PLATFORM_REPORT_ROLES as readonly string[]).includes(role),
  );
}

export function canOpenOrgReport(isOrgAdmin: boolean, isMember: boolean): boolean {
  return isOrgAdmin && isMember;
}
