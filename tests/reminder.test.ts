import { describe, expect, it } from "vitest";
import { DAYS_AHEAD, isTime, plan } from "../src/lib/reminder.ts";
import { hintDue } from "../src/components/SaveHint.tsx";

const at = (h: number, m = 0) => new Date(2026, 11, 29, h, m);
const show = (d: Date) => `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${d.getMinutes()}`;

describe("reminders", () => {
  it("starts today when the time is still ahead, one a day", () => {
    const days = plan(at(9), "18:30", false).map(show);
    expect(days).toHaveLength(DAYS_AHEAD);
    expect(days.slice(0, 4)).toEqual(["12/29 18:30", "12/30 18:30", "12/31 18:30", "1/1 18:30"]);
  });
  it("skips today once played, and keeps tomorrow", () => {
    expect(show(plan(at(9), "18:30", true)[0])).toBe("12/30 18:30");
  });
  it("never plans a moment that has passed", () => {
    expect(show(plan(at(18, 30), "18:30", false)[0])).toBe("12/30 18:30");
    expect(show(plan(at(23), "00:05", false)[0])).toBe("12/30 0:5");
  });
  it("knows a time when it sees one", () => {
    expect(["00:00", "23:59"].every(isTime)).toBe(true);
    expect(["", "24:00", "9:30", "12:60", null].some(isTime)).toBe(false);
  });
});

describe("the hint to back up", () => {
  it("comes back, but rarely", () => {
    expect(Array.from({ length: 61 }, (_, n) => n).filter(hintDue)).toEqual([1, 5, 20, 40, 60]);
  });
});
