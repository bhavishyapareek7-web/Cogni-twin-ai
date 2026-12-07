import { describe, expect, it } from "vitest";
import { focusEnd, remainingSeconds } from "./focus-timer";
describe("focus timer", () => {
  it("one hour lasts exactly 3600 seconds", () => expect(remainingSeconds(focusEnd(60, 1000), 1000)).toBe(3600));
  it("elapsed wall time counts while the tab is hidden", () => expect(remainingSeconds(focusEnd(60, 1000), 1_801_000)).toBe(1800));
  it("ends at zero rather than a negative duration", () => expect(remainingSeconds(1000, 5000)).toBe(0));
});