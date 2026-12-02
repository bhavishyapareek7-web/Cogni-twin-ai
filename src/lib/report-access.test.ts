import { describe, expect, it } from "vitest";
import { hasPlatformReportAccess } from "./report-access";

describe("report-card access", () => {
  it("allows only platform reporting admin roles to open every-user reports", () => {
    expect(hasPlatformReportAccess(["super_admin"])).toBe(true);
    expect(hasPlatformReportAccess(["admin"])).toBe(true);
    expect(hasPlatformReportAccess(["support_admin"])).toBe(true);
    expect(hasPlatformReportAccess(["teacher"])).toBe(false);
    expect(hasPlatformReportAccess(["content_admin"])).toBe(false);
    expect(hasPlatformReportAccess([])).toBe(false);
  });

  it("denies report cards to organisation admins, teachers, parents and students", () => {
    for (const role of ["org_admin", "teacher", "parent", "student"]) {
      expect(hasPlatformReportAccess([role])).toBe(false);
    }
    expect(hasPlatformReportAccess(["org_admin", "teacher", "parent"])).toBe(false);
  });
});
