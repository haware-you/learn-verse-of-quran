import { describe, expect, it } from "vitest";
import { juzOf, lengthOf, nextKey, PATH, questionById, questions, verse, verses } from "../src/lib/content.ts";
import {
  answer, canHint, correctOption, currentStep, dealItem, emptyState, hint, mixUps, progress, startRound,
  currentSurah, type GameState, type Scope,
} from "../src/lib/game.ts";
import { addDays, levelFor, pointsFor, review, starsFor } from "../src/lib/rules.ts";
import { cleanName, parseState } from "../src/lib/storage.ts";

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
function choose(state: GameState, right: boolean): number[] {
  const round = state.open!;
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
  it("covers both juz and leaves out ambiguous verses", () => {
    const count = (juz: number, t: string) => of(t).filter((q) => juzOf(q.surah) === juz).length;
    expect([...verses.values()].filter((v) => juzOf(v.s) === 30).length).toBe(564);
    expect(count(30, "surah")).toBe(564 - 13); // also found in another surah
    expect(count(30, "next")).toBe(527 - 21); // more than one possible next verse
    expect(verses.size).toBe(564 + 431 + 731);
    // Juz 29 also loses the verses that are too long to fit.
    expect([count(29, "surah"), count(29, "next"), count(29, "order")]).toEqual([396, 381, 302]);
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
  it("keeps options inside the juz, and short enough for a phone", () => {
    const rand = seeded(3);
    for (const q of questions.filter((q) => q.type !== "order")) {
      expect(verse(q.key).words.length).toBeLessThanOrEqual(21);
      for (const o of dealItem(q, rand).options) {
        expect(juzOf(q.type === "surah" ? Number(o) : verse(o).s)).toBe(juzOf(q.surah));
        if (q.type === "next") expect(verse(o).words.length).toBeLessThanOrEqual(juzOf(q.surah) === 29 || q.surah < 57 ? 14 : 21);
      }
    }
  });
  it("sizes verses by the longest one shown", () => {
    expect([lengthOf("112:1"), lengthOf("67:19"), lengthOf("112:1", "67:19")]).toEqual(["short", "longest", "longest"]);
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

describe.each(["guess", "puzzle", "mix"] as const)("a %s round", (mode) => {
  const scope: Scope = { mode, surah: null };
  it("plays a perfect round", () => {
    let s = startRound(emptyState(), scope, DAY, seeded());
    let last;
    for (let i = 0; i < 5; i++) s = (last = answer(s, choose(s, true), DAY)).state;
    expect(last!.result).toMatchObject({ stars: 3, points: 90, correct: 5, bestCombo: 5 }); // 10+12+14+16+18+20
    expect(s.points).toBe(90);
    expect(s.open).toBeNull();
    expect(progress(s, DAY).today).toBe(1);
  });

  it("brings misses and hinted answers back", () => {
    const rand = seeded(3);
    let s = startRound(emptyState(), scope, DAY, rand);
    expect(startRound(s, scope, DAY, rand)).toBe(s); // continues, never deals twice
    const ids = s.open!.items.map((i) => i.id);
    const surahs = ids.map((id) => questionById.get(id)!.surah);
    expect(new Set(ids.map((id) => id.split("|")[1])).size).toBe(5);
    for (const n of surahs) expect(surahs.filter((x) => x === n).length).toBeLessThanOrEqual(2);

    const miss = answer(s, choose(s, false), DAY);
    expect(miss).toMatchObject({ correct: false, points: 0, combo: 0 });
    s = hint(miss.state, rand);
    expect(s.open!.hints).toBe(1);
    for (let i = 0; i < 4; i++) s = answer(s, choose(s, true), DAY).state;
    expect(currentStep(s.open!)).toMatchObject({ item: 0, attempt: 2, position: 6, total: 6 });
    expect(canHint(s.open!)).toBe(false);
    const end = answer(s, choose(s, true), DAY);
    expect(end.result).toMatchObject({ stars: 2, points: 60, correct: 4 }); // 0+5+12+14+16+3+10
    s = end.state;
    expect(ids.map((id) => s.memory[id].box)).toEqual([1, 1, 2, 2, 2]);
    expect(mixUps(s).length).toBe(ids[0].startsWith("order|") ? 0 : 1);

    const tomorrow = startRound(s, scope, addDays(DAY, 1), rand).open!.items.map((i) => i.id);
    expect(tomorrow).toEqual(expect.arrayContaining(ids.slice(0, 2)));
  });

  it("survives a year of daily play", () => {
    const rand = seeded(9);
    let s = emptyState();
    for (let d = 0; d < 365; d++) {
      const day = addDays("2026-01-01", d);
      s = startRound(s, scope, day, rand);
      expect(s.open!.items.length).toBe(5);
      while (s.open) s = answer(s, choose(s, rand() > 0.2), day).state;
    }
    expect(s.rounds).toBe(365);
    expect(JSON.stringify(s).length).toBeLessThan(200_000);
  });
});

describe("where questions come from", () => {
  const mix: Scope = { mode: "mix", surah: null };
  const surahsOf = (s: GameState) => s.open!.items.map((i) => questionById.get(i.id)!.surah);
  it("follows the path, and moves past what is memorised", () => {
    expect(PATH.length).toBe(69);
    expect(currentSurah(emptyState())).toBe(114);
    expect(currentSurah({ ...emptyState(), known: [114, 113, 112] })).toBe(111);
    expect(currentSurah({ ...emptyState(), known: [...PATH] })).toBe(114);
  });
  it("asks only about memorised surahs and the current one", () => {
    const known = [93, 97, 103, 108];
    for (let seed = 0; seed < 40; seed++) {
      const s = startRound({ ...emptyState(), known }, mix, DAY, seeded(seed));
      for (const n of surahsOf(s)) expect([...known, 114]).toContain(n);
    }
  });
  it("never asks a Juz 30 player about Juz 29", () => {
    for (const known of [[], [114], [103, 108], PATH.slice(0, 20)])
      for (const mode of ["mix", "guess", "puzzle"] as const)
        for (let seed = 0; seed < 15; seed++) {
          const s = startRound({ ...emptyState(), known }, { mode, surah: null }, DAY, seeded(seed));
          expect(s.open!.items.length).toBe(5);
          for (const n of surahsOf(s)) expect(juzOf(n)).toBe(30);
        }
  });
  it("stays inside the juz that were chosen", () => {
    const of = (juz: number) => PATH.filter((n) => juzOf(n) === juz);
    for (const known of [of(30), of(29), of(28), of(27), of(26), PATH.slice(0, 43), [...of(26), ...of(28)]])
      for (const mode of ["mix", "guess", "puzzle"] as const) {
        const allowed = new Set(known.map(juzOf));
        let s: GameState = { ...emptyState(), known, memory: { "next|112:1": { box: 1, dueOn: DAY, seen: 1, wrong: 1 }, "next|67:1": { box: 1, dueOn: DAY, seen: 1, wrong: 1 }, "next|53:1": { box: 1, dueOn: DAY, seen: 1, wrong: 1 } } };
        expect(allowed).toContain(juzOf(currentSurah(s)));
        expect(progress(s, DAY).due).toBe([30, 29, 27].filter((j) => allowed.has(j as 30)).length);
        for (let seed = 0; seed < 10; seed++) {
          s = startRound({ ...s, open: null }, { mode, surah: null }, DAY, seeded(seed));
          expect(s.open!.items.length).toBe(5);
          for (const n of surahsOf(s)) expect(allowed).toContain(juzOf(n));
        }
      }
  });
  it("plays any single surah, without asking which surah it is", () => {
    for (const surah of PATH) {
      const s = startRound(emptyState(), { mode: "mix", surah }, DAY, seeded(surah));
      const items = s.open!.items;
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      expect(items.length).toBe(({ 103: 3, 65: 3, 66: 2, 49: 4 } as Record<number, number>)[surah] ?? 5);
      expect(items.every((i) => i.id.includes(`|${surah}:`) && !i.id.startsWith("surah|"))).toBe(true);
    }
  });
  it("replaces an unfinished round only when another is asked for", () => {
    const s = startRound(emptyState(), mix, DAY, seeded());
    expect(startRound(s, { ...mix }, DAY, seeded(2))).toBe(s);
    expect(startRound(s, { mode: "mix", surah: 112 }, DAY, seeded(2)).open!.scope.surah).toBe(112);
  });
  it("lights lanterns and reports the goal once", () => {
    let s: GameState = { ...emptyState(), goal: 1 };
    const reached: boolean[] = [];
    for (let r = 0; r < 2; r++) {
      s = startRound(s, mix, DAY, seeded(r));
      let last;
      while (s.open) s = (last = answer(s, choose(s, true), DAY)).state;
      expect(last!.result!.lanterns.reduce((n, l) => n + l.gained, 0)).toBe(5);
      reached.push(last!.result!.goalReached);
    }
    expect(reached).toEqual([true, false]);
    expect(progress(s, DAY).surahs.reduce((n, x) => n + x.lit, 0)).toBe(10);
  });
});

describe("puzzle details", () => {
  it("accepts either copy of a repeated word", () => {
    const q = questions.find((q) => q.type === "order" && new Set(verse(q.key).words).size < verse(q.key).words.length)!;
    const item = dealItem(q, seeded());
    const s: GameState = { ...emptyState(), open: { scope: { mode: "puzzle", surah: null }, items: [item], answers: [], hints: 0 } };
    const order = choose(s, true);
    const [a, b] = order.flatMap((i, at) => (order.some((j) => j !== i && item.options[j] === item.options[i]) ? [at] : []));
    [order[a], order[b]] = [order[b], order[a]];
    expect(answer(s, order, DAY).correct).toBe(true);
  });
  it("refuses an unfinished answer", () => {
    const s = startRound(emptyState(), { mode: "puzzle", surah: null }, DAY, seeded());
    expect(() => answer(s, [0], DAY)).toThrow();
  });
});

describe("saved state", () => {
  it("round-trips, and rejects damage", () => {
    const s = startRound(emptyState(), { mode: "mix", surah: null }, DAY, seeded());
    expect(parseState(JSON.stringify(s))).toEqual(s);
    for (const bad of ["", "{", "null", '{"v":3}', '{"v":2}']) expect(parseState(bad)).toBeNull();
  });
  it("upgrades version 1 without losing progress", () => {
    const { scope: _s, ...round } = startRound(emptyState(), { mode: "guess", surah: null }, DAY, seeded()).open!;
    const v1 = { v: 1, points: 77, combo: 2, bestCombo: 4, correct: 9, rounds: 2, perfect: 1, days: { [DAY]: 2 }, memory: {}, open: { guess: { mode: "guess", ...round } } };
    const s = parseState(JSON.stringify(v1))!;
    expect(s).toMatchObject({ v: 2, points: 77, rounds: 2, goal: 3, known: [], onboarded: false });
    expect(s.open!.scope).toEqual({ mode: "guess", surah: null });
    expect(answer(s, choose(s, true), DAY).correct).toBe(true);
  });
  it("fills in settings an older save does not have", () => {
    const { haptics: _h, ...older } = { ...emptyState(), points: 50 };
    expect(parseState(JSON.stringify(older))).toMatchObject({ points: 50, haptics: true });
  });
  it("keeps a nickname tidy, and copes without one", () => {
    expect(cleanName("  Abu   Bakar ")).toBe("Abu Bakar");
    expect(cleanName("x".repeat(50)).length).toBe(20);
    expect(cleanName(undefined)).toBe("");
    const { name: _n, ...older } = { ...emptyState(), points: 50 };
    expect(parseState(JSON.stringify(older))).toMatchObject({ points: 50, name: "" });
  });
  it("keeps an unfinished puzzle saved with the old tanween code points", () => {
    const q = questions.find((q) => q.type === "order" && verse(q.key).ar.includes("\u08F1"))!;
    const item = dealItem(q, seeded());
    const old = { ...item, options: item.options.map((w) => w.replaceAll("\u08F0", "\u0657").replaceAll("\u08F1", "\u065E").replaceAll("\u08F2", "\u0656")) };
    const s: GameState = { ...emptyState(), open: { scope: { mode: "puzzle", surah: null }, items: [old], answers: [], hints: 0 } };
    const loaded = parseState(JSON.stringify(s))!;
    expect(loaded.open!.items).toEqual([item]);
    expect(answer(loaded, choose(loaded, true), DAY).correct).toBe(true);
  });
  it("forgets questions that no longer exist", () => {
    const s = { ...emptyState(), points: 50, memory: { "surah|1:1": { box: 1, dueOn: DAY, seen: 1, wrong: 0 } } };
    expect(parseState(JSON.stringify(s))).toMatchObject({ points: 50, memory: {} });
  });
});

describe("Arabic text", () => {
  // Amiri draws these three as other marks: dhammatain became a percent sign.
  it("ships open tanween as the code points the font understands", () => {
    const text = (from: number) => [...verses.values()].filter((v) => v.s >= from).map((v) => v.ar).join(" ");
    const all = text(67);
    expect(text(1)).not.toMatch(/[\u0656\u0657\u065E]/);
    // The same counts as the King Fahd Complex's own Unicode text of Juz 29 and 30.
    expect(["\u08F0", "\u08F1", "\u08F2"].map((c) => all.split(c).length - 1)).toEqual([282, 146, 173]);
  });
});
