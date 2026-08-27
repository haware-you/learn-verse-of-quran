import { getCurrentUserId } from "@/lib/auth";
import { computeStreak, getStats } from "@/lib/queries";
import { getThemes } from "@/lib/content";
import { ThemeIconGlyph, themeVar } from "@/components/theme-visual";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
  const themes = await getThemes();

  let stats: Awaited<ReturnType<typeof getStats>> | null = null;
  let dbError: string | null = null;
  try {
    const userId = await getCurrentUserId();
    stats = await getStats(userId);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  if (dbError) {
    return (
      <p className="rounded-lg border px-4 py-3 text-sm" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
        {dbError}
      </p>
    );
  }
  if (!stats) return null;

  const accuracy = stats.roots.answered
    ? Math.round((100 * stats.roots.correct) / stats.roots.answered)
    : null;
  const streak = computeStreak(stats.days);
  const byTheme = new Map(stats.perTheme.map((t) => [t.themeId, t]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Progress</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--fg-muted)" }}>
          There is no daily quota — study whenever you want. This just records what you have done.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Metric label="Passages studied" value={stats.totals.completed} sub={`${stats.totals.total} started`} />
        <Metric label="Root answers" value={stats.roots.answered} sub={`${stats.roots.correct} correct`} />
        <Metric label="Root accuracy" value={accuracy === null ? "—" : `${accuracy}%`} />
        <Metric label="Day streak" value={streak} sub={`${stats.days.length} days active`} />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Coverage by theme</h2>
        <div className="space-y-2">
          {themes.map((theme) => {
            const row = byTheme.get(theme.id);
            const studied = row?.distinctAyahs ?? 0;
            const total = theme.entries.length;
            const pct = Math.round((100 * studied) / total);
            return (
              <div key={theme.id} className="flex items-center gap-3">
                <span
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                  style={{
                    color: themeVar(theme.id),
                    background: `color-mix(in srgb, ${themeVar(theme.id)} 14%, transparent)`,
                  }}
                >
                  <ThemeIconGlyph icon={theme.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="w-40 shrink-0 truncate text-xs font-medium">{theme.name_en}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--bg-sunken)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, background: themeVar(theme.id) }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right text-[11px] tabular-nums" style={{ color: "var(--fg-subtle)" }}>
                  {studied}/{total}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {stats.missed.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Roots you have missed most</h2>
          <div className="flex flex-wrap gap-2">
            {stats.missed.map((m) => (
              <span
                key={m.root}
                className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5"
                style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
              >
                <span className="arabic-sm text-lg">{m.root}</span>
                <span className="text-[11px] tabular-nums" style={{ color: "var(--fg-subtle)" }}>
                  ×{m.misses}
                </span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}>
      <div className="text-[11px] uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && (
        <div className="text-[11px]" style={{ color: "var(--fg-subtle)" }}>
          {sub}
        </div>
      )}
    </div>
  );
}
