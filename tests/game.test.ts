import { describe, expect, it } from "vitest";
import { nextKey, questionById, questions, verse, verses, type Mode } from "../src/lib/content.ts";
import {
  answer, canHint, correctOption, currentStep, dealItem, emptyState, hint, mixUps, progress, startRound,
  type GameState,
} from "../src/lib/game.ts";
import { addDays, levelFor, pointsFor, review, starsFor } from "../src/lib/rules.ts";
import { parseState } from "../src/lib/storage.ts";

function seeded(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DAY = "2026-02-27";

/** The right answer for the current question, or a wrong one. */
function choose(state: GameState, mode: Mode, right: boolean): number[] {
  const round = state.open[mode]!;
  const step = currentStep(round)!;
  const item = round.items[step.item];
  const q = questionById.get(item.id)!;
  if (q.type !== "order") {
    const i = item.options.indexOf(correctOption(q));
    return [right ? i : item.options.findIndex((_, j) => j !== i && !item.hinted.includes(j))];
  }
  const order: number[] = [];
  for (const w of verse(q.key).words) order.push(item.options.findIndex((o, i) => o === w && !order.includes(i)));
  return right ? order : item.options.map((_, i) => i);
}

describe("question pool", () => {
  const of = (t: string) => questions.filter((q) => q.type === t);
  it("covers Juz 30 and leaves out ambiguous verses", () => {
    expect(verses.size).toBe(564);
    expect(of("surah").length).toBe(564 - 13); // also found in another surah
    expect(of("next").length).toBe(527 - 21); // more than one possible next verse
    expect(questions.some((q) => q.type !== "order" && q.key === "83:10")).toBe(false);
  });
  it("deals four different options, exactly one right", () => {
    const rand = seeded();
    for (const q of questions.filter((q) => q.type !== "order")) {
      const { options } = dealItem(q, rand);
      const texts = options.map((o) => (q.type === "surah" ? o : verse(o).plain));
      expect(new Set(texts).size).toBe(4);
      expect(options.filter((o) => o === correctOption(q)).length).toBe(1);
      if (q.type === "next") expect(correctOption(q)).toBe(nextKey(q.key));
    }
  });
  it("never deals a puzzle that is already solved, or loses a word", () => {
    for (let seed = 0; seed < 5; seed++) {
      const rand = seeded(seed);
      for (const q of of("order")) {
        const { options } = dealItem(q, rand);
        expect(options.join(" ")).not.toBe(verse(q.key).ar);
        expect([...options].sort()).toEqual([...verse(q.key).words].sort());
      }
    }
  });
});

describe("rules", () => {
  it("scores", () => {
    expect(pointsFor({ isCorrect: true, attempt: 1, hinted: false, combo: 1 })).toBe(10);
    expect(pointsFor({ isCorrect: true, attempt: 1, hinted: false, combo: 50 })).toBe(20);
    expect(pointsFor({ isCorrect: false, attempt: 1, hinted: false, combo: 0 })).toBe(0);
    expect([starsFor(0, 0), starsFor(1, 1), starsFor(3, 0)]).toEqual([3, 2, 1]);
    expect([99, 100, 300].map((p) => levelFor(p).level)).toEqual([1, 2, 3]);
  });
  it("schedules reviews", () => {
    expect(addDays(DAY, 3)).toBe("2026-03-02");
    expect(review({ box: 2, dueOn: "2026-03-01" }, true, DAY).box).toBe(2); // early: no promotion
    expect(review({ box: 2, dueOn: DAY }, true, DAY).box).toBe(3);
    expect(review({ box: 5, dueOn: DAY }, false, DAY)).toEqual({ box: 1, dueOn: "2026-02-28" });
  });
});

describe.each(["guess", "puzzle"] as const)("a %s round", (mode) => {
  it("plays a perfect round", () => {
    let s = startRound(emptyState(), mode, DAY, seeded());
    let last;
    for (let i = 0; i < 5; i++) s = (last = answer(s, mode, choose(s, mode, true), DAY)).state;
    expect(last!.result).toMatchObject({ stars: 3, points: 90, correct: 5, bestCombo: 5 }); // 10+12+14+16+18+20
    expect(s.points).toBe(90);
    expect(s.open[mode]).toBeUndefined();
    expect(progress(s, DAY).today).toBe(1);
  });

  it("brings misses and hinted answers back", () => {
    const rand = seeded(3);
    let s = startRound(emptyState(), mode, DAY, rand);
    expect(startRound(s, mode, DAY, rand)).toBe(s); // continues, never deals twice
    const ids = s.open[mode]!.items.map((i) => i.id);
    const surahs = ids.map((id) => questionById.get(id)!.surah);
    expect(new Set(ids.map((id) => id.split("|")[1])).size).toBe(5);
    for (const n of surahs) expect(surahs.filter((x) => x === n).length).toBeLessThanOrEqual(2);

    const miss = answer(s, mode, choose(s, mode, false), DAY);
    expect(miss).toMatchObject({ correct: false, points: 0, combo: 0 });
    s = hint(miss.state, mode, rand);
    expect(s.open[mode]!.hints).toBe(1);
    for (let i = 0; i < 4; i++) s = answer(s, mode, choose(s, mode, true), DAY).state;
    expect(currentStep(s.open[mode]!)).toMatchObject({ item: 0, attempt: 2, position: 6, total: 6 });
    expect(canHint(s.open[mode]!)).toBe(false);
    const end = answer(s, mode, choose(s, mode, true), DAY);
    expect(end.result).toMatchObject({ stars: 2, points: 60, correct: 4 }); // 0+5+12+14+16+3+10
    s = end.state;
    expect(ids.map((id) => s.memory[id].box)).toEqual([1, 1, 2, 2, 2]);
    expect(mixUps(s).length).toBe(mode === "guess" ? 1 : 0);

    const tomorrow = startRound(s, mode, addDays(DAY, 1), rand).open[mode]!.items.map((i) => i.id);
    expect(tomorrow).toEqual(expect.arrayContaining(ids.slice(0, 2)));
  });

  it("survives a year of daily play", () => {
    const rand = seeded(9);
    let s = emptyState();
    for (let d = 0; d < 365; d++) {
      const day = addDays("2026-01-01", d);
      s = startRound(s, mode, day, rand);
      expect(s.open[mode]!.items.length).toBe(5);
      while (s.open[mode]) s = answer(s, mode, choose(s, mode, rand() > 0.2), day).state;
    }
    expect(s.rounds).toBe(365);
    expect(JSON.stringify(s).length).toBeLessThan(200_000);
  });
});

describe("puzzle details", () => {
  it("accepts either copy of a repeated word", () => {
    const q = questions.find((q) => q.type === "order" && new Set(verse(q.key).words).size < verse(q.key).words.length)!;
    const item = dealItem(q, seeded());
    const s: GameState = { ...emptyState(), open: { puzzle: { mode: "puzzle", items: [item], answers: [], hints: 0 } } };
    const order = choose(s, "puzzle", true);
    const [a, b] = order.flatMap((i, at) => (order.some((j) => j !== i && item.options[j] === item.options[i]) ? [at] : []));
    [order[a], order[b]] = [order[b], order[a]];
    expect(answer(s, "puzzle", order, DAY).correct).toBe(true);
  });
  it("refuses an unfinished answer", () => {
    const s = startRound(emptyState(), "puzzle", DAY, seeded());
    expect(() => answer(s, "puzzle", [0], DAY)).toThrow();
  });
});

describe("saved state", () => {
  it("round-trips, and rejects damage", () => {
    const s = startRound(startRound(emptyState(), "guess", DAY, seeded()), "puzzle", DAY, seeded());
    expect(parseState(JSON.stringify(s))).toEqual(s);
    for (const bad of ["", "{", "null", '{"v":2}']) expect(parseState(bad)).toBeNull();
  });
  it("forgets questions that no longer exist", () => {
    const s = { ...emptyState(), points: 50, memory: { "surah|1:1": { box: 1, dueOn: DAY, seen: 1, wrong: 0 } } };
    expect(parseState(JSON.stringify(s))).toMatchObject({ points: 50, memory: {} });
  });
});
