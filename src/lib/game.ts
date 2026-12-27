/**
 * The game engine: pure functions from one saved state to the next. No storage, no clock
 * and no React, so every rule here is covered by `npm test`.
 */
import {
  modeOf,
  nextKey,
  questionById,
  questions,
  surahName,
  verse,
  verses,
  type Mode,
  type Question,
  type QuestionType,
} from "./content.ts";
import {
  badgesFor,
  HINTS_PER_ROUND,
  levelFor,
  pointsFor,
  review,
  ROUND_SIZE,
  STAR_BONUS,
  starsFor,
  STRONG_BOX,
} from "./rules.ts";

export type Item = {
  /** Question id, `type|surah:ayah`. */
  id: string;
  /** Surah numbers, verse keys, or the shuffled words of the verse. */
  options: string[];
  /** Guess: option indexes a hint removed. Puzzle: indexes of the first words, in order. */
  hinted: number[];
};
export type Answer = { item: number; attempt: 1 | 2; correct: boolean; combo: number; points: number };
export type Round = { mode: Mode; items: Item[]; answers: Answer[]; hints: number };
export type Memory = {
  box: number;
  dueOn: string;
  seen: number;
  wrong: number;
  /** What it was mistaken for, and how often. Guess only. */
  mixed?: Record<string, number>;
};
export type GameState = {
  v: 1;
  points: number;
  combo: number;
  bestCombo: number;
  correct: number;
  rounds: number;
  perfect: number;
  /** Finished rounds per local day. */
  days: Record<string, number>;
  memory: Record<string, Memory>;
  open: Partial<Record<Mode, Round>>;
};

export const emptyState = (): GameState => ({
  v: 1,
  points: 0,
  combo: 0,
  bestCombo: 0,
  correct: 0,
  rounds: 0,
  perfect: 0,
  days: {},
  memory: {},
  open: {},
});

type Rand = () => number;

function shuffle<T>(xs: T[], rand: Rand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* -------------------------------------------------------------- dealing */

export const correctOption = (q: Question): string =>
  q.type === "surah" ? String(q.surah) : nextKey(q.key);

/** Three wrong options that are plausible: near by, similar in length, same ending. */
function distractors(q: Question, rand: Rand): string[] {
  if (q.type === "surah") {
    return [...surahName.keys()]
      .filter((s) => s !== q.surah)
      .map((s) => ({ s, rank: Math.abs(s - q.surah) + rand() * 8 }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((x) => String(x.s));
  }
  const target = verse(correctOption(q));
  const used = new Set([target.plain, verse(q.key).plain]);
  const ranked = [...verses.values()]
    .map((v) => ({
      v,
      rank:
        Math.abs(v.words.length - target.words.length) * 2 +
        (v.plain.at(-1) === target.plain.at(-1) ? 0 : 3) +
        (v.s === target.s ? 0 : 2) +
        rand() * 5,
    }))
    .sort((a, b) => a.rank - b.rank);
  const out: string[] = [];
  for (const { v } of ranked) {
    if (out.length === 3) break;
    if (used.has(v.plain)) continue;
    used.add(v.plain);
    out.push(v.key);
  }
  return out;
}

export function dealItem(q: Question, rand: Rand): Item {
  if (q.type === "order") {
    const { words, ar } = verse(q.key);
    let options = shuffle(words, rand);
    // A shuffle can land on the answer. Rotating always breaks it unless every word is equal.
    if (options.join(" ") === ar) options = [...options.slice(1), options[0]];
    return { id: q.id, options, hinted: [] };
  }
  return { id: q.id, options: shuffle([correctOption(q), ...distractors(q, rand)], rand), hinted: [] };
}

/**
 * Due reviews first, then new questions, then free practice. New ones come from a window
 * that starts at An-Nas and moves back. At most two from one surah while that is possible
 * (five in a row from An-Nas would all have the same answer), and never one verse twice.
 */
export function pickQuestions(state: GameState, mode: Mode, today: string, rand: Rand): Question[] {
  const pool = questions.filter((q) => modeOf(q.type) === mode);
  const due = pool
    .filter((q) => state.memory[q.id] && state.memory[q.id].dueOn <= today)
    .sort((a, b) => {
      const x = state.memory[a.id];
      const y = state.memory[b.id];
      return x.dueOn.localeCompare(y.dueOn) || x.box - y.box;
    });
  const fresh = pool.filter((q) => !state.memory[q.id]);
  const open = [...new Set(fresh.map((q) => q.surah))].slice(0, 5);
  const window = shuffle(fresh.filter((q) => open.includes(q.surah)), rand);

  const chosen: Question[] = [];
  const take = (from: Question[], cap: number) => {
    for (const q of from) {
      if (chosen.length === ROUND_SIZE) return;
      if (chosen.some((c) => c.key === q.key)) continue;
      if (chosen.filter((c) => c.surah === q.surah).length >= cap) continue;
      chosen.push(q);
    }
  };
  take(due, 2);
  take(window, 2);
  take(due, ROUND_SIZE);
  take(shuffle(pool, rand), 2);
  return shuffle(chosen, rand);
}

/** Continues the unfinished round of this mode if there is one. */
export function startRound(state: GameState, mode: Mode, today: string, rand: Rand): GameState {
  if (state.open[mode]) return state;
  const items = pickQuestions(state, mode, today, rand).map((q) => dealItem(q, rand));
  return { ...state, open: { ...state.open, [mode]: { mode, items, answers: [], hints: 0 } } };
}

/* -------------------------------------------------------------- playing */

export type Step = { item: number; attempt: 1 | 2; position: number; total: number };

/** Each question once, then each missed one a second time. Null when the round is over. */
export function currentStep(round: Round): Step | null {
  const queue = [
    ...round.items.map((_, item) => ({ item, attempt: 1 as const })),
    ...round.answers
      .filter((a) => a.attempt === 1 && !a.correct)
      .map((a) => ({ item: a.item, attempt: 2 as const })),
  ];
  const at = round.answers.length;
  return at < queue.length ? { ...queue[at], position: at + 1, total: queue.length } : null;
}

export type Result = {
  stars: 1 | 2 | 3;
  points: number;
  correct: number;
  total: number;
  bestCombo: number;
  hints: number;
  leveledUp: boolean;
  missed: { type: QuestionType; key: string }[];
};
export type Outcome = {
  state: GameState;
  correct: boolean;
  points: number;
  combo: number;
  /** Set when that was the last question. */
  result: Result | null;
};

/** `choice` is one option index for Guess, and every index in order for Puzzle. */
export function answer(state: GameState, mode: Mode, choice: number[], today: string): Outcome {
  const round = state.open[mode];
  const step = round && currentStep(round);
  if (!round || !step) throw new Error("No question to answer");
  const item = round.items[step.item];
  const q = questionById.get(item.id)!;
  const hinted = step.attempt === 1 && item.hinted.length > 0;

  let correct: boolean;
  if (q.type === "order") {
    if (new Set(choice).size !== item.options.length) throw new Error("Not every word is placed");
    // Compared as text, so either copy of a repeated word is right in either place.
    correct = choice.map((i) => item.options[i]).join(" ") === verse(q.key).ar;
  } else {
    if (choice.length !== 1 || item.options[choice[0]] === undefined) throw new Error("No such option");
    if (hinted && item.hinted.includes(choice[0])) throw new Error("That option was removed");
    correct = item.options[choice[0]] === correctOption(q);
  }

  const combo = correct ? state.combo + 1 : 0;
  const points = pointsFor({ isCorrect: correct, attempt: step.attempt, hinted, combo });
  const answers = [...round.answers, { item: step.item, attempt: step.attempt, correct, combo, points }];

  let memory = state.memory;
  if (step.attempt === 1) {
    // Only an unaided first try says anything about memory, so a hinted one comes back soon.
    const prev = memory[q.id] ?? null;
    const next: Memory = {
      ...review(prev, correct && !hinted, today),
      seen: (prev?.seen ?? 0) + 1,
      wrong: (prev?.wrong ?? 0) + (correct ? 0 : 1),
    };
    const mixed = { ...prev?.mixed };
    if (!correct && q.type !== "order") {
      const given = item.options[choice[0]];
      mixed[given] = (mixed[given] ?? 0) + 1;
    }
    if (Object.keys(mixed).length) next.mixed = mixed;
    memory = { ...memory, [q.id]: next };
  }

  const played: GameState = {
    ...state,
    points: state.points + points,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    correct: state.correct + (correct && step.attempt === 1 ? 1 : 0),
    memory,
    open: { ...state.open, [mode]: { ...round, answers } },
  };
  if (currentStep({ ...round, answers })) return { state: played, correct, points, combo, result: null };

  const missed = answers.filter((a) => a.attempt === 1 && !a.correct);
  const stars = starsFor(missed.length, round.hints);
  const total = answers.reduce((sum, a) => sum + a.points, 0) + STAR_BONUS[stars];
  const { [mode]: _done, ...open } = played.open;
  const finished: GameState = {
    ...played,
    points: played.points + STAR_BONUS[stars],
    rounds: played.rounds + 1,
    perfect: played.perfect + (stars === 3 ? 1 : 0),
    days: { ...played.days, [today]: (played.days[today] ?? 0) + 1 },
    open,
  };
  return {
    state: finished,
    correct,
    points,
    combo,
    result: {
      stars,
      points: total,
      correct: round.items.length - missed.length,
      total: round.items.length,
      bestCombo: Math.max(...answers.map((a) => a.combo)),
      hints: round.hints,
      leveledUp: levelFor(finished.points).level > levelFor(finished.points - total).level,
      missed: missed.map((a) => {
        const { type, key } = questionById.get(round.items[a.item].id)!;
        return { type, key };
      }),
    },
  };
}

export function canHint(round: Round): boolean {
  const step = currentStep(round);
  if (!step || step.attempt !== 1 || round.hints >= HINTS_PER_ROUND) return false;
  const item = round.items[step.item];
  // Puzzle: always leave at least two words to order.
  return item.id.startsWith("order|")
    ? item.hinted.length < item.options.length - 2
    : item.hinted.length === 0;
}

/** Guess: removes two wrong options. Puzzle: puts the next word in place. */
export function hint(state: GameState, mode: Mode, rand: Rand): GameState {
  const round = state.open[mode];
  if (!round || !canHint(round)) return state;
  const at = currentStep(round)!.item;
  const item = round.items[at];
  const q = questionById.get(item.id)!;
  let hinted: number[];
  if (q.type === "order") {
    const word = verse(q.key).words[item.hinted.length];
    hinted = [...item.hinted, item.options.findIndex((o, i) => o === word && !item.hinted.includes(i))];
  } else {
    const wrong = item.options.flatMap((o, i) => (o === correctOption(q) ? [] : [i]));
    wrong.splice(Math.floor(rand() * wrong.length), 1);
    hinted = wrong;
  }
  const items = round.items.map((it, i) => (i === at ? { ...it, hinted } : it));
  return { ...state, open: { ...state.open, [mode]: { ...round, items, hints: round.hints + 1 } } };
}

/* ------------------------------------------------------------- progress */

export function progress(state: GameState, today: string) {
  const surahs = new Map<number, { total: number; known: number; strong: number }>();
  const due: Record<Mode, number> = { guess: 0, puzzle: 0 };
  for (const q of questions) {
    const row = surahs.get(q.surah) ?? { total: 0, known: 0, strong: 0 };
    const m = state.memory[q.id];
    row.total++;
    if (m && m.box >= 2) row.known++;
    if (m && m.box >= STRONG_BOX) row.strong++;
    if (m && m.dueOn <= today) due[modeOf(q.type)]++;
    surahs.set(q.surah, row);
  }
  const map = [...surahs].map(([n, row]) => ({ n, name: surahName.get(n)!, ...row }));
  const daysThisMonth = Object.keys(state.days).filter((d) => d.slice(0, 7) === today.slice(0, 7)).length;
  return {
    level: levelFor(state.points),
    today: state.days[today] ?? 0,
    daysThisMonth,
    due,
    surahs: map,
    badges: badgesFor({
      rounds: state.rounds,
      perfectRounds: state.perfect,
      bestCombo: state.bestCombo,
      correct: state.correct,
      recovered: Object.values(state.memory).filter((m) => m.wrong > 0 && m.box >= STRONG_BOX).length,
      strongSurahs: map.filter((s) => s.strong === s.total).length,
      daysThisMonth,
    }),
  };
}

/** What is most often mistaken for something else, until it is strong again. */
export function mixUps(state: GameState, limit = 3) {
  return Object.entries(state.memory)
    .filter(([, m]) => m.mixed && m.box < STRONG_BOX)
    .flatMap(([id, m]) =>
      Object.entries(m.mixed!).map(([given, times]) => ({ question: questionById.get(id)!, given, times })),
    )
    .filter((x) => x.question)
    .sort((a, b) => b.times - a.times)
    .slice(0, limit);
}
