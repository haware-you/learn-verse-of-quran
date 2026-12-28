import { describe, expect, it } from "vitest";
import { questionById, questions, verse, vocabulary, wordOf } from "../src/lib/content.ts";
import { answer, correctOption, currentStep, dealItem, emptyState, hint, progress, startRound, wordProgress, type GameState, type Scope } from "../src/lib/game.ts";
import { addDays } from "../src/lib/rules.ts";
import { parseState } from "../src/lib/storage.ts";

const DAY = "2026-02-27";
const WORDS: Scope = { mode: "meaning", surah: null };
const seeded = (s: number) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0) >>> 0) / 4294967296;
const choose = (s: GameState, right = true) => {
  const item = s.open!.items[currentStep(s.open!)!.item];
  const i = item.options.indexOf(correctOption(questionById.get(item.id)!));
  return [right ? i : item.options.findIndex((_, j) => j !== i && !item.hinted.includes(j))];
};
const play = (s: GameState, day: string, seed: number, right = true) => {
  s = startRound(s, WORDS, day, seeded(seed));
  let last;
  while (s.open) s = (last = answer(s, choose(s, right || currentStep(s.open)!.attempt === 2), day)).state;
  return { state: s, result: last!.result! };
};

describe("Arti", () => {
  it("takes every meaning from the translation of its own verse", () => {
    expect(vocabulary.length).toBe(553);
    for (const q of vocabulary) {
      expect(verse(q.key).id.toLowerCase()).toContain(q.word.meaning.toLowerCase());
      expect(wordOf(q)).toBeTruthy();
    }
  });
  it("offers four different meanings, one right and none too close", () => {
    // Problems are collected, because an expect for each of 16,000 deals is slow.
    const byMeaning = Map.groupBy(vocabulary, (v) => v.word.meaning);
    const groups = (g?: string) => (g ? g.split(",") : []);
    const wrong: string[] = [];
    for (let seed = 1; seed < 30; seed++)
      for (const q of vocabulary) {
        const { options } = dealItem(q, seeded(seed * 1000 + q.word.at));
        if (new Set(options.map((o) => o.toLowerCase())).size !== 4) wrong.push(`${q.id} repeats`);
        if (options.filter((o) => o === q.word.meaning).length !== 1) wrong.push(`${q.id} right answers`);
        const mine = groups(q.word.group);
        for (const o of options)
          if (o !== q.word.meaning && !byMeaning.get(o)!.some((v) => v.word.kind === q.word.kind && !groups(v.word.group).some((g) => mine.includes(g))))
            wrong.push(`${q.id} ${o}`);
      }
    expect(wrong).toEqual([]);
  }, 20_000);
  it("stays out of the other games, and leaves lanterns alone", () => {
    expect(questions.some((q) => q.type === "mean")).toBe(false);
    const before = progress(emptyState(), DAY);
    const { state } = play(emptyState(), DAY, 3);
    const after = progress(state, addDays(DAY, 30));
    expect(after.surahs).toEqual(before.surahs);
    expect(after.due).toBe(0);
    expect(state.points).toBeGreaterThan(0);
    for (const mode of ["mix", "guess", "puzzle"] as const)
      expect(startRound(state, { mode, surah: null }, addDays(DAY, 9), seeded(4)).open!.items.every((i) => !i.id.startsWith("mean|"))).toBe(true);
  });
  it("starts with the shortest surahs, then reviews what was missed", () => {
    const first = startRound(emptyState(), WORDS, DAY, seeded(5)).open!.items.map((i) => i.id);
    expect(new Set(first).size).toBe(5);
    expect(first.every((id) => vocabulary.findIndex((q) => q.id === id) < 10)).toBe(true);
    const { state, result } = play(emptyState(), DAY, 5, false);
    expect(result.missed.length).toBe(5);
    expect(wordProgress(state, DAY)).toMatchObject({ known: 0, due: 0 });
    expect(wordProgress(state, addDays(DAY, 1)).due).toBe(5);
    const next = startRound(state, WORDS, addDays(DAY, 1), seeded(6)).open!.items.map((i) => i.id);
    expect(next.filter((id) => first.includes(id)).length).toBe(4); // and one new word
  });
  it("reaches every word, and still has rounds after that", () => {
    let s = emptyState();
    for (let d = 0; d < 560; d++) s = play(s, addDays(DAY, d), d + 1).state;
    expect(wordProgress(s, DAY).met.length).toBe(553);
    for (let d = 560; d < 700; d++) s = play(s, addDays(DAY, d), d + 1).state;
    expect(wordProgress(s, DAY).known).toBe(553);
  });
  it("hints, saves and reloads", () => {
    let s = hint(startRound(emptyState(), WORDS, DAY, seeded(7)), seeded(8));
    expect(s.open!.items[0].hinted.length).toBe(2);
    expect(s.open!.items[0].hinted).not.toContain(choose(s)[0]);
    s = answer(s, choose(s), DAY).state;
    expect(parseState(JSON.stringify(s))).toEqual(s);
    // A meaning that was reworded since makes the open round unplayable, not the save.
    const old = structuredClone(s);
    old.open!.items[1].options = ["a", "b", "c", "d"];
    expect(parseState(JSON.stringify(old))).toMatchObject({ open: null, points: s.points });
  });
  it("stays inside the chosen surah, and gets through all of it", () => {
    for (const surah of new Set(vocabulary.map((q) => q.surah))) {
      const own = vocabulary.filter((q) => q.surah === surah);
      const scope: Scope = { mode: "meaning", surah };
      let s = emptyState();
      const met = new Set<string>();
      for (let r = 0; r < Math.ceil(own.length / 5) + 1; r++) {
        s = startRound({ ...s, open: null }, scope, DAY, seeded(surah + r));
        const ids = s.open!.items.map((i) => i.id);
        expect(ids.length).toBe(Math.min(5, own.length));
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.every((id) => own.some((q) => q.id === id))).toBe(true);
        ids.forEach((id) => met.add(id));
        while (s.open) s = answer(s, choose(s), DAY).state;
      }
      expect(met.size).toBe(own.length);
      expect(wordProgress(s, DAY, surah)).toMatchObject({ total: own.length });
      expect(wordProgress(s, DAY, surah).met.length).toBe(own.length);
    }
    expect(wordProgress(emptyState(), DAY).total).toBe(vocabulary.length);
  });
});
