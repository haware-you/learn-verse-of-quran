import Link from "next/link";
import { getCurrentUserId } from "@/lib/auth";
import { listSessions } from "@/lib/queries";
import { getSurahs, getThemes } from "@/lib/content";
import { ThemeDot, themeVar } from "@/components/theme-visual";

export const dynamic = "force-dynamic";

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const { theme: themeFilter } = await searchParams;
  const themes = await getThemes();
  const surahs = await getSurahs();
  const surahName = new Map(surahs.map((s) => [s.surah, s.transliteration]));
  const themeById = new Map(themes.map((t) => [t.id, t]));

  let rows: Awaited<ReturnType<typeof listSessions>> = [];
  let dbError: string | null = null;
  try {
    const userId = await getCurrentUserId();
    rows = await listSessions(userId, { themeId: themeFilter });
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Journal</h1>
        <p className="mt-1 text-sm" style={{ color: "var(--fg-muted)" }}>
          Everything you have written, newest first.
        </p>
      </div>

      {dbError && (
        <p className="rounded-lg border px-4 py-3 text-sm" style={{ borderColor: "var(--danger)", color: "var(--danger)" }}>
          {dbError}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        <FilterChip href="/journal" active={!themeFilter} label="All" />
        {themes.map((t) => (
          <FilterChip
            key={t.id}
            href={`/journal?theme=${t.id}`}
            active={themeFilter === t.id}
            label={t.name_en}
            color={themeVar(t.id)}
          />
        ))}
      </div>

      {!rows.length && !dbError && (
        <p className="rounded-lg border px-4 py-8 text-center text-sm" style={{ borderColor: "var(--border)", color: "var(--fg-muted)" }}>
          Nothing here yet. <Link href="/" className="underline">Study a passage</Link> and it will appear.
        </p>
      )}

      <div className="space-y-2">
        {rows.map(({ session, reflection }) => {
          const theme = themeById.get(session.themeId);
          const ref = `${surahName.get(session.surah) ?? session.surah} ${session.surah}:${session.ayahStart}${
            session.ayahEnd !== session.ayahStart ? `–${session.ayahEnd}` : ""
          }`;
          return (
            <Link
              key={session.id}
              href={`/study/${session.id}`}
              className="flex gap-3 rounded-lg border p-3 transition-colors hover:bg-[var(--bg-sunken)]"
              style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
            >
              {theme && <ThemeDot id={theme.id} icon={theme.icon} />}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-medium">{ref}</span>
                  <span className="text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                    {theme?.name_en ?? session.themeId}
                    {" · "}
                    {new Date(session.startedAt).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                    {session.status !== "completed" && " · in progress"}
                    {session.isReview && " · review"}
                  </span>
                </div>
                {reflection?.messageWisdom && (
                  <p className="line-clamp-2 text-xs leading-relaxed" style={{ color: "var(--fg-muted)" }}>
                    {reflection.messageWisdom}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function FilterChip({
  href,
  active,
  label,
  color,
}: {
  href: string;
  active: boolean;
  label: string;
  color?: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
      style={{
        borderColor: active ? (color ?? "var(--accent)") : "var(--border)",
        color: active ? (color ?? "var(--accent)") : "var(--fg-muted)",
        background: active ? `color-mix(in srgb, ${color ?? "var(--accent)"} 10%, transparent)` : "transparent",
      }}
    >
      {label}
    </Link>
  );
}
