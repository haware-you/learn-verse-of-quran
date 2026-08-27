import Link from "next/link";
import { Flame, CheckCircle2, Target, Layers } from "lucide-react";
import { getCurrentUserId } from "@/lib/auth";
import { selectDaily } from "@/lib/daily";
import { computeStreak, findTodaysSessionFor, getStats } from "@/lib/queries";
import { getThemes } from "@/lib/content";
import { DailyRoulette } from "@/components/daily-roulette";
import { ThemeIconGlyph, themeVar } from "@/components/theme-visual";

export const dynamic = "force-dynamic";

export default async function DailyPage() {
  let userId: string;
  try {
    userId = await getCurrentUserId();
  } catch (err) {
    return (
      <div
        className="rounded-lg border px-4 py-3 text-sm"
        style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
      >
        <p className="font-medium">The database is not reachable.</p>
        <p className="mt-1 opacity-90">{err instanceof Error ? err.message : String(err)}</p>
        <p className="mt-2" style={{ color: "var(--fg-muted)" }}>
          Run <code>npm run db:init</code>, then reload.
        </p>
      </div>
    );
  }

  const [daily, stats, themes] = await Promise.all([selectDaily(userId), getStats(userId), getThemes()]);
  const existing = await findTodaysSessionFor(userId, daily.pick.surah, daily.pick.focus);

  const streak = computeStreak(stats.days);
  const accuracy = stats.roots.answered
    ? Math.round((100 * stats.roots.correct) / stats.roots.answered)
    : null;

  const seenTotal = daily.totalCount - daily.unseenCount;
  const corpusPct = Math.round((100 * seenTotal) / daily.totalCount);

  const today = new Date(`${daily.date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const perTheme = new Map(stats.perTheme.map((t) => [t.themeId, t]));

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-xs uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
          {today}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Today&apos;s passage</h1>
        <p className="max-w-2xl text-sm" style={{ color: "var(--fg-muted)" }}>
          One passage a day, drawn across every theme. Unseen passages come first — once you
          have worked through them all it moves into review.
        </p>
      </div>

      <DailyRoulette
        reel={daily.reel}
        pick={daily.pick}
        date={daily.date}
        isReview={daily.isReview}
        previousThemeId={daily.previousThemeId}
        timesSeen={daily.timesSeen}
        existingSessionId={existing?.id ?? null}
        existingStatus={existing?.status ?? null}
      />

      {/* Stats ------------------------------------------------------------ */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={<Flame className="h-4 w-4" />}
          label="Day streak"
          value={streak === 0 ? "—" : String(streak)}
          hint={streak === 0 ? "Study today to start one" : streak === 1 ? "day" : "days in a row"}
        />
        <Stat
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Completed"
          value={String(stats.totals.completed)}
          hint={`of ${stats.totals.total} started`}
        />
        <Stat
          icon={<Target className="h-4 w-4" />}
          label="Root accuracy"
          value={accuracy === null ? "—" : `${accuracy}%`}
          hint={
            stats.roots.answered
              ? `${stats.roots.correct} of ${stats.roots.answered} roots`
              : "No roots answered yet"
          }
        />
        <Stat
          icon={<Layers className="h-4 w-4" />}
          label="Corpus seen"
          value={`${corpusPct}%`}
          hint={`${seenTotal} of ${daily.totalCount} passages`}
        />
      </div>

      {/* Per-theme progress ----------------------------------------------- */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Themes</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {themes.map((theme) => {
            const row = perTheme.get(theme.id);
            const done = row?.distinctAyahs ?? 0;
            const pct = Math.round((100 * done) / theme.entries.length);
            return (
              <div
                key={theme.id}
                className="flex items-center gap-3 rounded-lg border px-3 py-2.5"
                style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
              >
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    color: themeVar(theme.id),
                    backgroundColor: `color-mix(in srgb, ${themeVar(theme.id)} 14%, transparent)`,
                  }}
                >
                  <ThemeIconGlyph icon={theme.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">{theme.name_en}</span>
                    <span
                      className="shrink-0 text-[11px] tabular-nums"
                      style={{ color: "var(--fg-subtle)" }}
                    >
                      {done}/{theme.entries.length}
                    </span>
                  </div>
                  <div
                    className="h-1 w-full overflow-hidden rounded-full"
                    style={{ background: "var(--bg-sunken)" }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: themeVar(theme.id) }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-xs" style={{ color: "var(--fg-subtle)" }}>
        Want to choose the theme yourself instead?{" "}
        <Link href="/" className="underline">
          Pick a theme
        </Link>
        .
      </p>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div
      className="rounded-xl border p-4"
      style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
    >
      <div
        className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide"
        style={{ color: "var(--fg-subtle)" }}
      >
        {icon}
        {label}
      </div>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px]" style={{ color: "var(--fg-subtle)" }}>
        {hint}
      </p>
    </div>
  );
}
