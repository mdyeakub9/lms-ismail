import { describe, expect, it } from "vitest";
import { boughtText, payAgainPath } from "./payment.js";

const course = { id: "c1", title: "Dakhil-2027" };

describe("what a payment was for (REQ-STU-080)", () => {
  it("names the course, the registration, or both, and links back to the same choice", () => {
    expect(boughtText({ course, registrationAmountMinor: null })).toBe("Dakhil-2027");
    expect(boughtText({ course: null, registrationAmountMinor: 5 })).toBe("Dakhil registration");
    expect(boughtText({ course, registrationAmountMinor: 5 })).toBe("Dakhil-2027 + Dakhil registration");
    expect(payAgainPath({ course, registrationAmountMinor: null })).toBe("/courses/c1/pay");
    expect(payAgainPath({ course, registrationAmountMinor: 5 })).toBe("/courses/c1/pay?registration=1");
    expect(payAgainPath({ course: null, registrationAmountMinor: 5 })).toBe("/registration");
  });
});
