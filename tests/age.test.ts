import { describe, expect, it } from "vitest";
import { checkAge, isAdult, isClosed } from "../src/lib/age.ts";

const today = new Date(2026, 11, 28, 9, 30);
const at = (day: number, month: number, year: number, now = today) => checkAge({ day, month, year }, now);

describe("age question", () => {
  it("opens on the 18th birthday, not the day before", () => {
    expect(at(28, 12, 2008)).toBe("adult");
    expect(at(29, 12, 2008)).toBe("minor");
    expect(at(1, 1, 1990)).toBe("adult");
    expect(at(1, 1, 2018)).toBe("minor");
  });
  it("counts a leap-day birthday from 1 March", () => {
    expect(at(29, 2, 2008, new Date(2026, 1, 28))).toBe("minor");
    expect(at(29, 2, 2008, new Date(2026, 2, 1))).toBe("adult");
  });
  it("refuses dates that cannot be right", () => {
    for (const d of [[31, 2, 2000], [0, 1, 2000], [1, 13, 2000], [29, 2, 2007], [29, 12, 2026], [1, 1, 1800], [1, 1, 90], [NaN, 1, 2000]])
      expect(at(d[0], d[1], d[2])).toBe("invalid");
  });
  it("closes for a while after a no", () => {
    expect(isClosed({ answer: "minor", until: 100 }, 99)).toBe(true);
    expect(isClosed({ answer: "minor", until: 100 }, 100)).toBe(false);
    expect(isAdult({ answer: "minor", until: 0 })).toBe(false);
    expect(isAdult(null)).toBe(false);
  });
});
