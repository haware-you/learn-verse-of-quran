import { notFound } from "next/navigation";
import Link from "next/link";
import { getCurrentUserId } from "@/lib/auth";
import { getSession } from "@/lib/queries";
import {
  getPassage,
  getRootIndex,
  getSurahMeta,
  getTheme,
  getWords,
  getAsbab,
} from "@/lib/content";
import { pickQuizWords, type AyahWords } from "@/lib/quiz";
import { StudyFlow } from "@/components/study-flow";

export const dynamic = "force-dynamic";

export default async function StudyPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const userId = await getCurrentUserId();
  const session = await getSession(userId, sessionId);
  if (!session) notFound();

  const theme = await getTheme(session.themeId);
  if (!theme) notFound();

  const [surahMeta, verses, rootIndex] = await Promise.all([
    getSurahMeta(session.surah),
    getPassage(session.surah, session.ayahStart, session.ayahEnd),
    getRootIndex(),
  ]);

  // Words for the whole passage, so a lexically thin focus ayah can fall back to context.
  const passageWords: AyahWords[] = [];
  for (let a = session.ayahStart; a <= session.ayahEnd; a++) {
    passageWords.push({ ayah: a, words: await getWords(session.surah, a) });
  }

  const quizWords = pickQuizWords(passageWords, session.focusAyah, rootIndex, session.id);

  // Whether Stage 3 exists at all. Checked across the WHOLE range — an occasion of
  // revelation can attach to any verse in a passage, not only the focus ayah.
  let hasAsbab = false;
  for (let a = session.ayahStart; a <= session.ayahEnd; a++) {
    if (await getAsbab(session.surah, a)) {
      hasAsbab = true;
      break;
    }
  }

  const entry = theme.entries.find(
    (e) =>
      e.surah === session.surah &&
      e.ayahStart === session.ayahStart &&
      e.ayahEnd === session.ayahEnd,
  );

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-block text-xs underline"
        style={{ color: "var(--fg-subtle)" }}
      >
        ← All themes
      </Link>

      <StudyFlow
        sessionId={session.id}
        theme={{
          id: theme.id,
          name: theme.name_en,
          icon: theme.icon,
        }}
        passage={{
          surah: session.surah,
          surahName: surahMeta.transliteration,
          surahNameArabic: surahMeta.name,
          ayahStart: session.ayahStart,
          ayahEnd: session.ayahEnd,
          focusAyah: session.focusAyah,
          verses,
          note: entry?.note ?? "",
        }}
        quizWords={quizWords}
        hasAsbab={hasAsbab}
        isReview={session.isReview}
        previousThemeId={session.previousThemeId}
        alreadyCompleted={session.status === "completed"}
      />
    </div>
  );
}
