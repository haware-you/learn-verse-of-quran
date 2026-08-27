import Link from "next/link";
import type { Theme } from "@/lib/theme-tokens";
import { ThemeDot } from "@/components/theme-visual";
import { SectionHeader } from "@/components/canvas";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * The last seven days.
 *
 * Study days are marked by a dot as well as a tone, and today is marked by a filled
 * ground as well as the coral numeral — neither state depends on colour alone.
 */
export function WeekStrip({ days, streak }: { days: string[]; streak: number }) {
  const studied = new Set(days);
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return { date: d, key: iso(d) };
  });

  return (
    <section>
      <SectionHeader
        title="This week"
        action={
          <span className="text-xs tabular-nums" style={{ color: "var(--fg-subtle)" }}>
            {streak} day streak
          </span>
        }
      />
      <ol className="grid grid-cols-7 gap-1">
        {week.map(({ date, key }, i) => {
          const isToday = i === 6;
          const didStudy = studied.has(key);
          return (
            <li key={key} className="text-center">
              <div className="mb-1.5 text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                {DAY_LABELS[date.getDay()]}
              </div>
              <div
                className="mx-auto flex h-11 w-full max-w-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[13px] tabular-nums"
                style={{
                  background: isToday ? "var(--bg-sunken)" : "transparent",
                  color: isToday ? "var(--accent)" : "var(--fg)",
                  fontWeight: isToday ? 600 : 400,
                }}
              >
                {date.getDate()}
                <span
                  aria-hidden="true"
                  className="block h-1 w-1 rounded-full"
                  style={{ background: didStudy ? "var(--fg-muted)" : "transparent" }}
                />
                <span className="sr-only">{didStudy ? "studied" : "no session"}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export type JournalItem = {
  id: string;
  themeId: string;
  surahName: string;
  ref: string;
  excerpt: string | null;
  startedAt: Date;
  status: string;
};

function relative(from: Date) {
  const mins = Math.round((Date.now() - from.getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * Recent reflections. Single-user app, so the reference's avatar column carries the
 * theme icon instead of a face — it still tells you at a glance what kind of passage
 * each entry was.
 */
export function JournalTimeline({
  items,
  themes,
}: {
  items: JournalItem[];
  themes: Theme[];
}) {
  const byId = new Map(themes.map((t) => [t.id, t]));

  return (
    <section>
      <SectionHeader
        title="Recent reflections"
        action={
          <Link href="/journal" className="text-xs underline" style={{ color: "var(--fg-subtle)" }}>
            All
          </Link>
        }
      />

      {items.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--fg-subtle)" }}>
          Nothing yet. Your written answers will collect here as you finish sessions.
        </p>
      ) : (
        <ol className="space-y-5">
          {items.map((item) => {
            const theme = byId.get(item.themeId);
            return (
              <li key={item.id} className="flex gap-3">
                {theme ? (
                  <ThemeDot id={theme.id} icon={theme.icon} />
                ) : (
                  <span className="h-6 w-6 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] font-medium">
                      {theme?.name_en ?? item.themeId}
                    </span>
                    <span
                      className="shrink-0 text-[11px]"
                      style={{ color: "var(--fg-subtle)" }}
                    >
                      {relative(item.startedAt)}
                    </span>
                  </div>

                  {item.excerpt ? (
                    <p
                      className="quote mt-1 line-clamp-3 text-[13px] leading-relaxed"
                      style={{ color: "var(--fg-muted)" }}
                    >
                      {item.excerpt}
                    </p>
                  ) : (
                    <p className="mt-1 text-[13px]" style={{ color: "var(--fg-subtle)" }}>
                      {item.status === "completed" ? "Completed" : "In progress"} — nothing written yet.
                    </p>
                  )}

                  <Link
                    href={`/study/${item.id}`}
                    className="mt-1.5 inline-block text-[12px] font-medium"
                    style={{ color: "var(--accent)" }}
                  >
                    {item.surahName} {item.ref}
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
