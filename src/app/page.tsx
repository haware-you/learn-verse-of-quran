import Link from "next/link";
import { getPassage, getSurahMeta, getThemes } from "@/lib/content";
import { getCurrentUserId } from "@/lib/auth";
import { computeStreak, getRootAnswers, getSeenForUser, getStats, listSessions } from "@/lib/queries";
import { selectDaily } from "@/lib/daily";
import { ThemeIconGlyph, themeVar } from "@/components/theme-visual";
import { SectionHeader, SplitCanvas } from "@/components/canvas";
import { PassageHero } from "@/components/passage-hero";
import { JournalTimeline, WeekStrip, type JournalItem } from "@/components/rail-modules";
import { Prologue } from "@/components/prologue";
import { startSession } from "./actions";

export const dynamic = "force-dynamic";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default async function Home() {
  const themes = await getThemes();

  let userId: string;
  try {
    userId = await getCurrentUserId();
  } catch (err) {
    return <DbError message={err instanceof Error ? err.message : String(err)} />;
  }

  const [seen, stats, recent, daily] = await Promise.all([
    getSeenForUser(userId),
    getStats(userId),
    listSessions(userId, { limit: 5 }),
    selectDaily(userId),
  ]);

  const seenKeys = new Set(seen.map((s) => `${s.surah}:${s.ayah}`));
  const byId = new Map(themes.map((t) => [t.id, t]));

  /* ---- Hero: continue what is open, otherwise offer today's passage ---- */

  const open = recent.find((r) => r.session.status === "in_progress");
  const heroSource = open
    ? {
        themeId: open.session.themeId,
        surah: open.session.surah,
        ayahStart: open.session.ayahStart,
        ayahEnd: open.session.ayahEnd,
        focus: open.session.focusAyah,
        href: `/study/${open.session.id}`,
        isReview: open.session.isReview,
        previousThemeId: open.session.previousThemeId,
      }
    : {
        themeId: daily.pick.themeId,
        surah: daily.pick.surah,
        ayahStart: daily.pick.ayahStart,
        ayahEnd: daily.pick.ayahEnd,
        focus: daily.pick.focus,
        href: null,
        isReview: daily.isReview,
        previousThemeId: daily.previousThemeId,
      };

  const [heroMeta, heroVerses, heroRoots] = await Promise.all([
    getSurahMeta(heroSource.surah),
    getPassage(heroSource.surah, heroSource.ayahStart, heroSource.ayahEnd),
    open ? getRootAnswers(open.session.id) : Promise.resolve([]),
  ]);

  // Stage 1 is done the moment a session exists; the rest are inferred from what has
  // actually been written. A completed session is all five regardless.
  const r = open?.reflection;
  const stagesDone = !open
    ? 0
    : open.session.status === "completed"
      ? 5
      : 1 +
        (heroRoots.length > 0 ? 1 : 0) +
        (r?.contextNote ? 1 : 0) +
        (r?.asbabNote ? 1 : 0) +
        (r?.messageWisdom ? 1 : 0);

  const heroTheme = byId.get(heroSource.themeId) ?? themes[0];

  /* ---- Rail ---- */

  const journal: JournalItem[] = await Promise.all(
    recent.map(async (row) => {
      const meta = await getSurahMeta(row.session.surah);
      const ref =
        row.session.ayahStart === row.session.ayahEnd
          ? `${row.session.surah}:${row.session.ayahStart}`
          : `${row.session.surah}:${row.session.ayahStart}–${row.session.ayahEnd}`;
      return {
        id: row.session.id,
        themeId: row.session.themeId,
        surahName: meta.transliteration,
        ref,
        excerpt:
          row.reflection?.messageWisdom ??
          row.reflection?.application ??
          row.reflection?.contextNote ??
          null,
        startedAt: row.session.startedAt,
        status: row.session.status,
      };
    }),
  );

  const done = stats.totals?.completed ?? 0;

  return (
    <>
      <Prologue />
      <SplitCanvas
      rail={
        <div className="space-y-10">
          <WeekStrip days={stats.days} streak={computeStreak(stats.days)} />
          <JournalTimeline items={journal} themes={themes} />
        </div>
      }
    >
      <div className="space-y-14">
        <header className="max-w-xl">
          <h1 className="display text-[40px] leading-[1.05] sm:text-[48px]">
            {greeting()},
            <br />
            Abdullah
          </h1>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--fg-muted)" }}>
            {done === 0
              ? "Nothing studied yet. Pick a theme below and you will be given a passage you have not seen — read it, work out its roots, then explain it back in your own words."
              : `${done} ${done === 1 ? "passage" : "passages"} worked through so far, across ${
                  stats.perTheme.length
                } ${stats.perTheme.length === 1 ? "theme" : "themes"}. ${
                  open ? "You left one open." : "Ready for the next one."
                }`}
          </p>
        </header>

        <PassageHero
          theme={heroTheme}
          meta={heroMeta}
          verses={heroVerses}
          focusAyah={heroSource.focus}
          stagesDone={stagesDone}
          href={heroSource.href}
          isReview={heroSource.isReview}
          previousThemeName={
            heroSource.previousThemeId
              ? (byId.get(heroSource.previousThemeId)?.name_en ?? null)
              : null
          }
        />

        <section>
          <SectionHeader
            title="Themes"
            action={
              <span className="text-xs tabular-nums" style={{ color: "var(--fg-subtle)" }}>
                {themes.length} of 12
              </span>
            }
          />

          <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
            {themes.map((theme) => {
              const seenCount = theme.entries.filter((e) =>
                seenKeys.has(`${e.surah}:${e.focus}`),
              ).length;

              return (
                <li key={theme.id}>
                  <form action={startSession.bind(null, theme.id)}>
                    <button
                      type="submit"
                      className="group w-full text-left transition-transform hover:-translate-y-0.5"
                    >
                      {/* Icon + name + colour always travel together — twelve hues cannot
                          be told apart by colour alone, so the tile is never just a swatch. */}
                      <span
                        className="flex aspect-[3/4] w-full items-center justify-center rounded-md"
                        style={{
                          color: themeVar(theme.id),
                          background: `color-mix(in srgb, ${themeVar(theme.id)} 12%, var(--bg-raised))`,
                        }}
                      >
                        <ThemeIconGlyph icon={theme.icon} className="h-8 w-8" />
                      </span>
                      <span className="mt-3 block text-[15px] font-medium leading-snug">
                        {theme.name_en}
                      </span>
                      <span
                        className="quote mt-0.5 block text-[13px]"
                        style={{ color: "var(--fg-muted)" }}
                      >
                        {theme.entries.length} passages · {seenCount} seen
                      </span>
                    </button>
                  </form>
                </li>
              );
            })}

            {/* A visible gap is honest; a hidden one looks like a bug. */}
            {Array.from({ length: Math.max(0, 12 - themes.length) }).map((_, i) => (
              <li key={`pending-${i}`} className="opacity-40">
                <span
                  className="flex aspect-[3/4] w-full items-center justify-center rounded-md border border-dashed text-[11px]"
                  style={{ borderColor: "var(--border-strong)", color: "var(--fg-subtle)" }}
                >
                  Coming soon
                </span>
                <span
                  className="mt-3 block text-[15px] font-medium leading-snug"
                  style={{ color: "var(--fg-subtle)" }}
                >
                  Not yet written
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      </SplitCanvas>
    </>
  );
}

function DbError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 md:px-10">
      <div
        className="rounded-2xl border px-5 py-4 text-sm"
        style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
      >
        <p className="font-medium">The database is not reachable.</p>
        <p className="mt-1 opacity-90">{message}</p>
        <p className="mt-3" style={{ color: "var(--fg-muted)" }}>
          Run <code>npm run db:init</code>, then reload. See{" "}
          <Link href="/sources" className="underline">
            Sources
          </Link>{" "}
          for what the app reads from disk.
        </p>
      </div>
    </div>
  );
}
