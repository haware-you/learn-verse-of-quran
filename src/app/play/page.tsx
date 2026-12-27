import { Check, Lock, Play, Sparkles } from "lucide-react";
import { getCurrentUserId } from "@/lib/auth";
import { getMixUps, getOpenRound, getProgress } from "@/lib/play/queries";
import { DAILY_GOAL } from "@/lib/play/rules";
import { startGuess } from "./actions";
import { StartButton } from "@/components/play/start-button";

export const dynamic = "force-dynamic";

async function load() {
  const userId = await getCurrentUserId();
  const [open, progress, mixUps] = await Promise.all([
    getOpenRound(userId),
    getProgress(userId),
    getMixUps(userId),
  ]);
  return { open, progress, mixUps };
}

export default async function PlayPage() {
  let data: Awaited<ReturnType<typeof load>>;
  try {
    data = await load();
  } catch (err) {
    console.error("play:", err);
    return (
      <div className="play-panel" role="alert">
        <p className="font-bold">Database belum siap.</p>
        <p className="mt-1">
          Jalankan <code>npm run db:init</code>, lalu muat ulang halaman ini.
        </p>
      </div>
    );
  }
  const { open, progress, mixUps } = data;
  const { level, points, today, daysThisMonth, due, surahs, badges } = progress;

  return (
    <div className="space-y-8">
      <header>
        <h1>Tebak ayat</h1>
        <p className="muted mt-1">Juz 30. Satu putaran, 5 soal, tanpa batas waktu.</p>
      </header>

      <section className="play-field space-y-4" aria-label="Level dan poin">
        <div className="flex items-end justify-between gap-4">
          <p className="text-3xl font-bold leading-none">Level {level.level}</p>
          <p className="font-medium">{points} poin</p>
        </div>
        <div className="play-bar" aria-hidden="true">
          <span style={{ width: `${(100 * level.into) / level.size}%` }} />
        </div>
        <p className="text-sm">
          {level.toNext} poin lagi ke level {level.level + 1}
        </p>
      </section>

      <form action={startGuess}>
        <StartButton>
          <Play className="h-5 w-5" aria-hidden="true" />
          {open ? "Lanjutkan" : "Mulai"}
        </StartButton>
        <p className="muted mt-3 text-center text-sm">
          {open
            ? "Putaran terakhir belum selesai."
            : due > 0
              ? `${due} soal perlu diulang hari ini.`
              : "Tidak ada ulangan hari ini. Kamu akan dapat soal baru."}
        </p>
      </form>

      <section className="play-panel" aria-labelledby="goal">
        <h2 id="goal">Target hari ini</h2>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex gap-2" aria-hidden="true">
            {Array.from({ length: DAILY_GOAL }, (_, i) => (
              <span
                key={i}
                className="grid h-9 w-9 place-items-center rounded-full"
                style={{
                  background: i < today ? "var(--play-field)" : "transparent",
                  color: "var(--play-field-ink)",
                  border: "2px solid var(--play-field)",
                }}
              >
                {i < today ? <Check className="h-5 w-5" /> : null}
              </span>
            ))}
          </div>
          <p>
            {today >= DAILY_GOAL
              ? `Tercapai: ${today} putaran`
              : `${today} dari ${DAILY_GOAL} putaran`}
          </p>
        </div>
        <p className="muted mt-3 text-sm">Kamu main {daysThisMonth} hari bulan ini.</p>
      </section>

      {mixUps.length > 0 ? (
        <section aria-labelledby="mixups">
          <h2 id="mixups">Sering tertukar</h2>
          <ul className="mt-3 space-y-3">
            {mixUps.map((m) => (
              <li key={`${m.reference}-${m.given}`} className="play-panel">
                <p className="arabic-sm text-2xl" lang="ar">
                  {m.arabic}
                </p>
                <p className="mt-2 text-sm">
                  <strong>{m.reference}</strong>
                  {m.isSurah
                    ? `, tapi kamu jawab ${m.given}`
                    : `, lanjutannya tertukar dengan ${m.given}`}
                  {m.times > 1 ? ` (${m.times} kali)` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="badges">
        <h2 id="badges">Lencana</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {badges.map((b) => {
            const earned = b.now >= b.goal;
            const Icon = earned ? Sparkles : Lock;
            return (
              <li key={b.id} className="play-panel flex items-center gap-3">
                <span
                  className="grid h-11 w-11 flex-none place-items-center rounded-full"
                  style={{
                    background: earned ? "var(--play-field)" : "var(--play-tile)",
                    color: earned ? "var(--play-field-ink)" : "var(--play-muted)",
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold">{b.name}</p>
                  <p className="muted text-sm">
                    {b.how}
                    {earned ? ". Sudah didapat" : `. ${b.now} dari ${b.goal}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="map">
        <h2 id="map">Peta Juz 30</h2>
        <p className="muted mt-1 text-sm">
          Angka menunjukkan soal yang sudah kamu jawab benar tanpa bantuan.
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {surahs.map((s) => (
            <li key={s.surah} className="play-panel space-y-2 !p-3">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{s.name}</span>
                <span className="muted">
                  {s.known}/{s.total}
                </span>
              </div>
              <div className="play-bar !h-2" aria-hidden="true" style={{ background: "var(--play-tile)" }}>
                <span style={{ width: `${(100 * s.known) / s.total}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
