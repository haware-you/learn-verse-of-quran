import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Verse, SurahMeta } from "@/lib/content";
import type { Theme } from "@/lib/theme-tokens";
import { ThemeIconGlyph, themeVar } from "@/components/theme-visual";
import { startDailySession } from "@/app/actions";

const STAGES = ["Read", "Roots", "Wording", "Occasion", "Re-explain"] as const;

/**
 * The hero.
 *
 * Carries ONLY the Arabic and the translation. Root definitions, asbab and tafsir are
 * returned by server actions after a stage is submitted and must never reach the initial
 * page payload — a spoiler in the HTML source defeats the entire exercise, however
 * good it looks. See CLAUDE.md, "Reveal discipline".
 */
export function PassageHero({
  theme,
  meta,
  verses,
  focusAyah,
  stagesDone,
  href,
  isReview,
  previousThemeName,
}: {
  theme: Theme;
  meta: SurahMeta;
  verses: Verse[];
  focusAyah: number;
  /** 0–5. Drives the count and the spine; never a percentage bar as well. */
  stagesDone: number;
  href: string | null;
  isReview: boolean;
  previousThemeName?: string | null;
}) {
  const focus = verses.find((v) => v.ayah === focusAyah) ?? verses[0];
  // The hero shows the FOCUS ayah only — a passage can run to a dozen verses and an
  // unbounded card would push everything else off the page. So the label names the
  // verse actually on screen, and the surrounding range is stated separately rather
  // than implied by a reference that does not match the text beneath it.
  const focusRef = `${meta.surah}:${focus.ayah}`;
  const passageRange =
    verses.length > 1
      ? `${meta.surah}:${verses[0].ayah}–${verses[verses.length - 1].ayah}`
      : null;

  return (
    <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center">
      {/* The paper card — the one elevated element on the page. */}
      <div className="paper px-6 py-8 sm:px-10 sm:py-10">
        <div
          className="mb-6 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em]"
          style={{ color: "var(--fg-subtle)" }}
        >
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-full"
            style={{
              color: themeVar(theme.id),
              backgroundColor: `color-mix(in srgb, ${themeVar(theme.id)} 14%, transparent)`,
            }}
          >
            <ThemeIconGlyph icon={theme.icon} className="h-3.5 w-3.5" />
          </span>
          {theme.name_en}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums normal-case tracking-normal">{focusRef}</span>
        </div>

        {/* Arabic never sits on a tinted ground and never loses its leading — the focus
            ayah is marked by weight and its theme rail, as everywhere else in the app. */}
        <p
          className="arabic"
          lang="ar"
          style={{ ["--theme-color" as string]: themeVar(theme.id) }}
        >
          {focus.ar}
        </p>

        <p
          className="mt-6 border-t pt-6 text-sm leading-relaxed"
          style={{ color: "var(--fg-muted)", borderColor: "var(--border)" }}
        >
          {focus.en}
        </p>

        {passageRange && (
          <p className="mt-4 text-xs tabular-nums" style={{ color: "var(--fg-subtle)" }}>
            The full passage runs {passageRange} — you will read all of it in the session.
          </p>
        )}
      </div>

      {/* Rail beside the card: what this is, how far in you are. */}
      <div className="space-y-5">
        <div>
          <h2 className="display text-[28px] leading-[1.1]">{meta.transliteration}</h2>
          <p className="quote mt-1 text-sm" style={{ color: "var(--fg-muted)" }}>
            {meta.translationEn}
          </p>
        </div>

        <p className="text-sm tabular-nums" style={{ color: "var(--fg-muted)" }}>
          <span className="font-semibold" style={{ color: "var(--accent)" }}>
            {stagesDone}
          </span>{" "}
          / {STAGES.length} stages
        </p>

        {/* Stage spine. State reads from shape and label, not colour alone. */}
        <ol className="space-y-2.5">
          {STAGES.map((stage, i) => {
            const done = i < stagesDone;
            const current = i === stagesDone;
            return (
              <li key={stage} className="flex items-center gap-2.5 text-xs">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{
                    background: done ? themeVar(theme.id) : "transparent",
                    boxShadow: done
                      ? "none"
                      : `inset 0 0 0 ${current ? 2 : 1}px ${
                          current ? themeVar(theme.id) : "var(--border-strong)"
                        }`,
                  }}
                />
                <span
                  style={{
                    color: done || current ? "var(--fg)" : "var(--fg-subtle)",
                    fontWeight: current ? 500 : 400,
                  }}
                >
                  {stage}
                </span>
                <span className="sr-only">
                  {done ? "— done" : current ? "— current" : "— not started"}
                </span>
              </li>
            );
          })}
        </ol>

        {isReview && (
          <p className="text-xs" style={{ color: "var(--fg-subtle)" }}>
            A review — you last saw this
            {previousThemeName ? ` under ${previousThemeName}` : " under another theme"}.
          </p>
        )}

        {href ? (
          <Link
            href={href}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-medium transition-opacity hover:opacity-90"
            style={{ background: "var(--ink)", color: "var(--ink-fg)" }}
          >
            Continue studying
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <form action={startDailySession}>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-medium transition-opacity hover:opacity-90"
              style={{ background: "var(--ink)", color: "var(--ink-fg)" }}
            >
              Study today&apos;s passage
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
