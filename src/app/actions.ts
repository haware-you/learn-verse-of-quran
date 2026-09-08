"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/auth";
import { getPassageAsbab, getRoot, getTafsir, getWords, type TafsirEntry } from "@/lib/content";
import {
  completeSession,
  createSession,
  findTodaysSessionFor,
  getReflection,
  getRootAnswers,
  getSession,
  saveAiFeedback,
  saveReflection,
  saveRootAnswer,
  type ReflectionPatch,
} from "@/lib/queries";
import { selectDaily } from "@/lib/daily";
import { selectEntry } from "@/lib/select-ayah";
import { checkRoot } from "@/lib/quiz";
import { generateFeedback, type Feedback } from "@/lib/feedback";

/**
 * Reveal content (root definitions, asbab, tafsir) is returned by these actions AFTER a
 * stage is submitted — it is never included in the initial page payload. If it were, it
 * would sit in the HTML source and the whole exercise would be pointless.
 */

export async function startSession(themeId: string) {
  const userId = await getCurrentUserId();
  const selection = await selectEntry(userId, themeId);
  const { entry } = selection;

  const session = await createSession({
    userId,
    themeId,
    surah: entry.surah,
    ayahStart: entry.ayahStart,
    ayahEnd: entry.ayahEnd,
    focusAyah: entry.focus,
    isReview: selection.isReview,
    previousThemeId: selection.previousThemeId,
  });

  redirect(`/study/${session.id}`);
}

/**
 * Starts the session for today's passage.
 *
 * The pick is recomputed here rather than accepted from the client — the page already
 * knows the answer, but trusting it would let anyone start a session on any passage and
 * quietly defeat the point of a daily. `findTodaysSessionFor` keeps a reload or a second
 * tab from orphaning a session that is already under way.
 */
export async function startDailySession() {
  const userId = await getCurrentUserId();
  const daily = await selectDaily(userId);
  const { pick } = daily;

  const existing = await findTodaysSessionFor(userId, pick.surah, pick.focus);
  if (existing) redirect(`/study/${existing.id}`);

  const session = await createSession({
    userId,
    themeId: pick.themeId,
    surah: pick.surah,
    ayahStart: pick.ayahStart,
    ayahEnd: pick.ayahEnd,
    focusAyah: pick.focus,
    isReview: daily.isReview,
    previousThemeId: daily.previousThemeId,
  });

  redirect(`/study/${session.id}`);
}

export type RootReveal = {
  position: number;
  form: string;
  expectedRoot: string;
  userRoot: string;
  isCorrect: boolean;
  /** Verbatim Lane's Lexicon entry, or null where no Lane match exists. */
  lane: string | null;
  /** MACHINE-GENERATED gloss. Labelled as such in the UI; never shown as lexicography. */
  machineSummary: string | null;
  quranFrequency: number;
  distinctForms: number;
  forms: { form: string; count: number }[];
  occurrences: { s: number; a: number; form: string }[];
};

/**
 * Grades the root answers. The comparison is deterministic and runs on the server —
 * no model decides whether a root is right.
 */
export async function submitRootAnswers(
  sessionId: string,
  answers: { position: number; ayah: number; form: string; root: string; meaning: string }[],
): Promise<RootReveal[]> {
  const userId = await getCurrentUserId();
  const session = await getSession(userId, sessionId);
  if (!session) throw new Error("Session not found");

  const reveals: RootReveal[] = [];

  for (const a of answers) {
    // Re-derive the expected root from source data rather than trusting the client.
    const words = await getWords(session.surah, a.ayah);
    const word = words.find((w) => w.p === a.position);
    const expected = word?.root ?? "";
    if (!expected) continue;

    const isCorrect = checkRoot(a.root, expected);

    await saveRootAnswer({
      sessionId,
      wordPosition: a.position,
      wordForm: a.form,
      expectedRoot: expected,
      userRoot: a.root,
      isCorrect,
      userMeaning: a.meaning,
    });

    const record = await getRoot(expected);
    reveals.push({
      position: a.position,
      form: a.form,
      expectedRoot: expected,
      userRoot: a.root,
      isCorrect,
      lane: record?.lane ?? null,
      machineSummary: record?.machineSummary ?? null,
      quranFrequency: record?.occurrenceCount ?? 0,
      distinctForms: record?.distinctForms ?? 0,
      forms: record?.forms.slice(0, 12) ?? [],
      occurrences:
        record?.occurrences
          .filter((o) => !(o.s === session.surah && o.a === a.ayah))
          .slice(0, 6)
          .map((o) => ({ s: o.s, a: o.a, form: o.form })) ?? [],
    });
  }
  return reveals;
}

export async function submitContext(sessionId: string, contextNote: string) {
  await requireSession(sessionId);
  await saveReflection(sessionId, { contextNote });
}

/** Returns the al-Wahidi entries for the passage, only after the user has written theirs. */
export async function submitAsbab(
  sessionId: string,
  asbabNote: string,
): Promise<{ ayah: number; text: string }[]> {
  const session = await requireSession(sessionId);
  await saveReflection(sessionId, { asbabNote });
  return getPassageAsbab(session.surah, session.ayahStart, session.ayahEnd);
}

export type FinishResult = {
  tafsir: TafsirEntry[];
  feedback: Feedback | null;
  /** Set when AI feedback was unavailable. The session still completes regardless. */
  feedbackError: string | null;
};

/**
 * Stage 4. Saves the three-part reflection, reveals the tafsir, then attempts AI feedback.
 * AI is additive and never load-bearing: if the key is missing or the call fails, the
 * session still completes and the tafsir is still shown.
 */
export async function submitReflection(
  sessionId: string,
  patch: Pick<ReflectionPatch, "messageWisdom" | "correlation" | "application">,
): Promise<FinishResult> {
  const userId = await getCurrentUserId();
  const session = await getSession(userId, sessionId);
  if (!session) throw new Error("Session not found");

  await saveReflection(sessionId, patch);
  await completeSession(userId, sessionId);

  const tafsir = await getTafsir(session.surah, session.focusAyah);

  let feedback: Feedback | null = null;
  let feedbackError: string | null = null;
  try {
    const [reflection, rootRows, asbab] = await Promise.all([
      getReflection(sessionId),
      getRootAnswers(sessionId),
      getPassageAsbab(session.surah, session.ayahStart, session.ayahEnd),
    ]);

    const result = await generateFeedback({
      session,
      reflection,
      rootAnswers: rootRows,
      tafsir,
      asbab,
    });

    if (result) {
      feedback = result.feedback;
      await saveAiFeedback(sessionId, result.model, result.feedback);
    } else {
      feedbackError = "No AI key configured — set AI_GATEWAY_API_KEY to enable feedback.";
    }
  } catch (err) {
    feedbackError = err instanceof Error ? err.message : "Feedback request failed.";
  }
  revalidatePath("/journal");
  revalidatePath("/stats");

  return { tafsir, feedback, feedbackError };
}

async function requireSession(sessionId: string) {
  const userId = await getCurrentUserId();
  const session = await getSession(userId, sessionId);
  if (!session) throw new Error("Session not found");
  return session;
}
