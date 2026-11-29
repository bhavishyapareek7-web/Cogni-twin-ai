import { describe, expect, it } from "vitest";
import { learningJourney } from "./learning-journey";

describe("learning procedure", () => {
  it("starts with Classroom", () => expect(learningJourney[0]?.to).toBe("/classroom"));
  it("places AI Twin immediately after Classroom", () => expect(learningJourney[1]?.to).toBe("/dashboard"));
});