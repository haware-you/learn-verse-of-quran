import { describe, expect, it } from "vitest";
import { checkAge, isAdult, isClosed } from "../src/lib/age.ts";

describe("age question", () => {
  it("opens at 18", () => {
    expect(checkAge(18)).toBe("adult");
    expect(checkAge(17)).toBe("minor");
    expect(checkAge(120)).toBe("adult");
    expect(checkAge(1)).toBe("minor");
  });
  it("refuses ages that cannot be right", () => {
    for (const n of [0, -5, 121, 999, 17.5, NaN]) expect(checkAge(n)).toBe("invalid");
  });
  it("closes for a while after a no", () => {
    expect(isClosed({ answer: "minor", until: 100 }, 99)).toBe(true);
    expect(isClosed({ answer: "minor", until: 100 }, 100)).toBe(false);
    expect(isAdult({ answer: "minor", until: 0 })).toBe(false);
    expect(isAdult(null)).toBe(false);
  });
});
