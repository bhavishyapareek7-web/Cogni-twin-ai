import { describe, expect, it } from "vitest";
import { canOpenOrgReport, hasPlatformReportAccess } from "./report-access";

describe("report-card access", () => {
  it("allows only platform reporting admin roles to open every-user reports", () => {
    expect(hasPlatformReportAccess(["super_admin"])).toBe(true);
    expect(hasPlatformReportAccess(["admin"])).toBe(true);
    expect(hasPlatformReportAccess(["support_admin"])).toBe(true);
    expect(hasPlatformReportAccess(["teacher"])).toBe(false);
    expect(hasPlatformReportAccess(["content_admin"])).toBe(false);
    expect(hasPlatformReportAccess([])).toBe(false);
  });

  it("requires organisation admin rights and membership of that organisation", () => {
    expect(canOpenOrgReport(true, true)).toBe(true);
    expect(canOpenOrgReport(true, false)).toBe(false);
    expect(canOpenOrgReport(false, true)).toBe(false);
  });
});
