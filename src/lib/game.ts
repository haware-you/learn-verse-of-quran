/**
 * The game engine: pure functions from one saved state to the next. No storage, no clock
 * and no React, so every rule here is covered by `npm test`.
 */
import {
  juzOf,
  modeOf,
  PATH,
  nextKey,
  questionById,
  questions,
  surahName,
  verse,
  verses,
  vocabulary,
  type Mode,
  type Question,
  type QuestionType,
  type Word,
} from "./content.ts";
import {
  badgesFor,
  DEFAULT_GOAL,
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
  /** Question id, `type|surah:ayah`, and for a word its place in the verse. */
  id: string;
  /** Surah numbers, verse keys, or the shuffled words of the verse. */
  options: string[];
  /** Guess: option indexes a hint removed. Puzzle: indexes of the first words, in order. */
  hinted: number[];
};
export type Answer = {
  item: number;
  attempt: 1 | 2;
  correct: boolean;
  combo: number;
  points: number;
  /** This answer added light to the surah's lantern. */
  lit: boolean;
};
/** What a round is dealt from: the verse games together, one game, or one surah. "mix" never includes Arti. */
export type Scope = { mode: Mode | "mix"; surah: number | null };
export type Round = { scope: Scope; items: Item[]; answers: Answer[]; hints: number };
export type Memory = {
  box: number;
  dueOn: string;
  seen: number;
  wrong: number;
  /** What it was mistaken for, and how often. Guess only. */
  mixed?: Record<string, number>;
};
export type GameState = {
  v: 2;
  onboarded: boolean;
  /** What the guide calls the player. Empty when they would rather not say. */
  name: string;
  /** Surahs the player has memorised and wants to revise. Questions stay inside the juz of these. */
  known: number[];
  /** Rounds a day. */
  goal: number;
  /** Small vibrations. */
  haptics: boolean;
  points: number;
  combo: number;
  bestCombo: number;
  correct: number;
  rounds: number;
  perfect: number;
  /** Finished rounds per local day. */
  days: Record<string, number>;
  memory: Record<string, Memory>;
  open: Round | null;
};

export const emptyState = (): GameState => ({
  v: 2,
  onboarded: false,
  name: "",
  known: [],
  goal: DEFAULT_GOAL,
  haptics: true,
  points: 0,
  combo: 0,
  bestCombo: 0,
  correct: 0,
  rounds: 0,
  perfect: 0,
  days: {},
  memory: {},
  open: null,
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
  q.type === "mean" ? q.word!.meaning : q.type === "surah" ? String(q.surah) : nextKey(q.key);

/** Small words that two meanings may share without being alike. */
const COMMON = new Set("yang orang orang-orang telah akan kamu kami aku dia engkau seorang benar-benar maha sangat musim".split(" "));
function tooClose(a: Word, b: Word): boolean {
  const groups = a.group?.split(",") ?? [];
  if (b.group?.split(",").some((g) => groups.includes(g))) return true;
  const words = new Set(a.meaning.toLowerCase().split(" ").filter((w) => !COMMON.has(w)));
  return b.meaning.toLowerCase().split(" ").some((w) => words.has(w));
}

/**
 * Three wrong options that are plausible: near by, similar in length, same ending. They stay
 * in the same juz, or a player who has only learned one of them could rule them out.
 */
function distractors(q: Question, rand: Rand): string[] {
  if (q.type === "mean") {
    // Same kind of word and about as long, but never close enough in meaning to be right too.
    const word = q.word!;
    const out = new Set<string>();
    const ranked = vocabulary
      .filter((v) => v.word.kind === word.kind && !tooClose(v.word, word))
      .map((v) => ({ meaning: v.word.meaning, rank: Math.abs(v.word.meaning.length - word.meaning.length) / 4 + rand() * 6 }))
      .sort((a, b) => a.rank - b.rank);
    for (const { meaning } of ranked) if (out.size < 3) out.add(meaning);
    return [...out];
  }
  if (q.type === "surah") {
    return [...surahName.keys()]
      .filter((s) => s !== q.surah && juzOf(s) === juzOf(q.surah))
      .map((s) => ({ s, rank: Math.abs(s - q.surah) + rand() * 8 }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((x) => String(x.s));
  }
  const target = verse(correctOption(q));
  const used = new Set([target.plain, verse(q.key).plain]);
  // Options stay about as long as the answer: four long verses mean endless scrolling.
  const longest = Math.max(14, target.words.length);
  const ranked = [...verses.values()]
    .filter((v) => juzOf(v.s) === juzOf(target.s) && v.words.length <= longest)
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

/** Known at least once without help: the question counts towards its surah's light. */
const isLit = (m: Memory | undefined) => !!m && m.box >= 2;

/**
 * The surahs a round may ask about when no single surah was picked: every surah in the juz the
 * player chose from. Someone revising Juz 29 is never asked about Juz 30. Everything, while
 * nothing is chosen.
 */
export function reach(state: GameState): number[] {
  const juz = new Set(state.known.map(juzOf));
  return juz.size ? PATH.filter((n) => juz.has(juzOf(n))) : PATH;
}

/**
 * The surah to work on now: the first one within reach that is not yet memorised and not yet
 * full of light. Once those run out, the first that is not strong.
 */
export function currentSurah(state: GameState): number {
  const open = (n: number) => questions.some((q) => q.surah === n && !isLit(state.memory[q.id]));
  const path = reach(state);
  return (
    path.find((n) => !state.known.includes(n) && open(n)) ??
    path.find(open) ??
    path.find((n) => questions.some((q) => q.surah === n && (state.memory[q.id]?.box ?? 0) < STRONG_BOX)) ??
    path[0]
  );
}

/**
 * Where new questions come from. This game tests memory, so it asks about surahs the player
 * has memorised, plus the one they are working on. With nothing memorised yet it opens the
 * first five, because five questions from An-Nas alone would all have the same answer.
 */
function window(state: GameState, fresh: Question[]): Set<number> {
  const left = new Set(fresh.map((q) => q.surah));
  if (!state.known.length) return new Set(PATH.filter((n) => left.has(n)).slice(0, 5));
  const next = reach(state).find((n) => !state.known.includes(n) && left.has(n));
  return new Set([...state.known.filter((n) => left.has(n)), ...(next ? [next] : [])]);
}

/** New words come in path order, from a small group, so the first rounds stay in the shortest surahs. */
const NEW_WORDS = 10;
function pickWords(state: GameState, surah: number | null, today: string, rand: Rand): Question[] {
  const pool = vocabulary.filter((q) => surah === null || q.surah === surah);
  const due = pool
    .filter((q) => state.memory[q.id]?.dueOn <= today)
    .sort((a, b) => state.memory[a.id].dueOn.localeCompare(state.memory[b.id].dueOn));
  const fresh = pool.filter((q) => !state.memory[q.id]).slice(0, NEW_WORDS);
  // One place is always for a new word: otherwise, at one round a day, reviews would crowd out the last ones.
  const queue = new Set([...due.slice(0, ROUND_SIZE - 1), ...shuffle(fresh, rand).slice(0, 1), ...due, ...shuffle(fresh, rand), ...shuffle(pool, rand)]);
  return shuffle([...queue].slice(0, ROUND_SIZE), rand);
}

/** Due reviews first, then new questions, then free practice. */
export function pickQuestions(state: GameState, scope: Scope, today: string, rand: Rand): Question[] {
  if (scope.mode === "meaning") return pickWords(state, scope.surah, today, rand);
  const within = new Set(reach(state));
  const pool = questions.filter(
    (q) =>
      (scope.mode === "mix" || modeOf(q.type) === scope.mode) &&
      // "Which surah is this?" gives itself away when the player has just picked the surah.
      (scope.surah === null ? within.has(q.surah) : q.surah === scope.surah && q.type !== "surah"),
  );
  const due = pool
    .filter((q) => state.memory[q.id] && state.memory[q.id].dueOn <= today)
    .sort((a, b) => {
      const x = state.memory[a.id];
      const y = state.memory[b.id];
      return x.dueOn.localeCompare(y.dueOn) || x.box - y.box;
    });
  const fresh = pool.filter((q) => !state.memory[q.id]);

  const chosen: Question[] = [];
  const take = (from: Question[], perSurah: number, sameVerse = false) => {
    for (const q of from) {
      if (chosen.length === ROUND_SIZE) return;
      if (chosen.some((c) => c.id === q.id || (!sameVerse && c.key === q.key))) continue;
      if (chosen.filter((c) => c.surah === q.surah).length >= perSurah) continue;
      chosen.push(q);
    }
  };

  if (scope.surah !== null) {
    // A short surah has fewer than five verses, so a verse may be asked about in two ways.
    // Al-'Asr has only three questions, and its round is that long.
    const rest = shuffle(pool, rand);
    take(due, ROUND_SIZE);
    take(shuffle(fresh, rand), ROUND_SIZE);
    take(rest, ROUND_SIZE);
    take(rest, ROUND_SIZE, true);
    return shuffle(chosen, rand);
  }

  const from = window(state, fresh);
  const met = pool.filter((q) => state.memory[q.id] || state.known.includes(q.surah));
  // At most two from one surah while that is possible.
  take(due, 2);
  take(shuffle(fresh.filter((q) => from.has(q.surah)), rand), 2);
  take(due, ROUND_SIZE);
  take(shuffle(met, rand), 2);
  const juz = juzOf(currentSurah(state));
  take(shuffle(pool.filter((q) => juzOf(q.surah) === juz), rand), 2);
  return shuffle(chosen, rand);
}

export const sameScope = (a: Scope, b: Scope) => a.mode === b.mode && a.surah === b.surah;

/**
 * Continues the unfinished round when the scope matches. A different scope replaces it:
 * every answer was already counted, so only the unasked questions are dropped.
 */
export function startRound(state: GameState, scope: Scope, today: string, rand: Rand): GameState {
  if (state.open && sameScope(state.open.scope, scope)) return state;
  const items = pickQuestions(state, scope, today, rand).map((q) => dealItem(q, rand));
  return { ...state, open: { scope, items, answers: [], hints: 0 } };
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
  /** The daily goal was reached with this round, not before it. */
  goalReached: boolean;
  /** Surahs in this round, and how many questions gained light. */
  lanterns: { surah: number; gained: number }[];
  missed: { id: string; type: QuestionType; key: string }[];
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
export function answer(state: GameState, choice: number[], today: string): Outcome {
  const round = state.open;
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

  let memory = state.memory;
  let lit = false;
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
    lit = isLit(next) && !isLit(prev ?? undefined);
    memory = { ...memory, [q.id]: next };
  }
  const answers = [...round.answers, { item: step.item, attempt: step.attempt, correct, combo, points, lit }];

  const played: GameState = {
    ...state,
    points: state.points + points,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    correct: state.correct + (correct && step.attempt === 1 ? 1 : 0),
    memory,
    open: { ...round, answers },
  };
  if (currentStep({ ...round, answers })) return { state: played, correct, points, combo, result: null };

  const missed = answers.filter((a) => a.attempt === 1 && !a.correct);
  const stars = starsFor(missed.length, round.hints);
  const total = answers.reduce((sum, a) => sum + a.points, 0) + STAR_BONUS[stars];
  const finished: GameState = {
    ...played,
    points: played.points + STAR_BONUS[stars],
    rounds: played.rounds + 1,
    perfect: played.perfect + (stars === 3 ? 1 : 0),
    days: { ...played.days, [today]: (played.days[today] ?? 0) + 1 },
    open: null,
  };
  const surahs = round.items.map((it) => questionById.get(it.id)!.surah);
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
      goalReached: finished.days[today] === state.goal,
      lanterns: [...new Set(surahs)].map((surah) => ({
        surah,
        gained: answers.filter((a) => a.lit && surahs[a.item] === surah).length,
      })),
      missed: missed.map((a) => {
        const { id, type, key } = questionById.get(round.items[a.item].id)!;
        return { id, type, key };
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
export function hint(state: GameState, rand: Rand): GameState {
  const round = state.open;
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
  return { ...state, open: { ...round, items, hints: round.hints + 1 } };
}

/* ------------------------------------------------------------- progress */

export function progress(state: GameState, today: string) {
  const surahs = new Map<number, { total: number; lit: number; strong: number }>();
  // Only what the next round would really ask.
  const within = new Set(reach(state));
  let due = 0;
  for (const q of questions) {
    const row = surahs.get(q.surah) ?? { total: 0, lit: 0, strong: 0 };
    const m = state.memory[q.id];
    row.total++;
    if (isLit(m)) row.lit++;
    if (m && m.box >= STRONG_BOX) row.strong++;
    if (m && m.dueOn <= today && within.has(q.surah)) due++;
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

/** The Arti game on its own: how many words are known, and every word met so far. Of one surah, or of all. */
export function wordProgress(state: GameState, today: string, surah: number | null = null) {
  const pool = vocabulary.filter((q) => surah === null || q.surah === surah);
  const met = pool.filter((q) => state.memory[q.id]);
  return {
    total: pool.length,
    known: met.filter((q) => isLit(state.memory[q.id])).length,
    due: met.filter((q) => state.memory[q.id].dueOn <= today).length,
    met: met.map((q) => ({ question: q, known: isLit(state.memory[q.id]) })),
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
