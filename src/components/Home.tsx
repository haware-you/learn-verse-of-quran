import { Check, Lock, Play, Sparkles } from "lucide-react";
import { reference, surahName, verse, type Mode } from "../lib/content.ts";
import { mixUps, progress, type GameState } from "../lib/game.ts";
import { DAILY_GOAL } from "../lib/rules.ts";
import { localDay } from "../lib/storage.ts";

const MODES: { mode: Mode; name: string; about: string }[] = [
  { mode: "guess", name: "Tebak", about: "Surah apa ini, dan apa ayat berikutnya?" },
  { mode: "puzzle", name: "Susun", about: "Urutkan kata menjadi satu ayat." },
];

export function Home({ state, onStart }: { state: GameState; onStart: (mode: Mode) => void }) {
  const p = progress(state, localDay());
  const mixed = mixUps(state);

  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <header>
        <h1>Main Ayat</h1>
        <p className="muted">Juz 30. Satu putaran, 5 soal, tanpa batas waktu.</p>
      </header>

      <section className="field stack" aria-label="Level dan poin">
        <div className="row between end">
          <p className="big">Level {p.level.level}</p>
          <p>{state.points} poin</p>
        </div>
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${(100 * p.level.into) / p.level.size}%` }} />
        </div>
        <p className="small">
          {p.level.toNext} poin lagi ke level {p.level.level + 1}
        </p>
      </section>

      <div className="stack">
        {MODES.map(({ mode, name, about }) => (
          <section key={mode} className="panel stack" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
            <div>
              <h2>{name}</h2>
              <p className="small muted">{about}</p>
            </div>
            <button type="button" className="btn" onClick={() => onStart(mode)}>
              <Play size={20} aria-hidden="true" />
              {state.open[mode] ? `Lanjutkan ${name}` : `Mulai ${name}`}
            </button>
            {p.due[mode] > 0 ? <p className="small">{p.due[mode]} soal perlu diulang hari ini.</p> : null}
          </section>
        ))}
      </div>

      <section className="panel stack" aria-labelledby="goal">
        <h2 id="goal">Target hari ini</h2>
        <div className="row">
          <div className="row" style={{ gap: "0.5rem" }} aria-hidden="true">
            {Array.from({ length: DAILY_GOAL }, (_, i) => (
              <span key={i} className="dot" data-on={i < p.today}>
                {i < p.today ? <Check size={20} /> : null}
              </span>
            ))}
          </div>
          <p>{p.today >= DAILY_GOAL ? `Tercapai: ${p.today} putaran` : `${p.today} dari ${DAILY_GOAL} putaran`}</p>
        </div>
        <p className="small muted">Kamu main {p.daysThisMonth} hari bulan ini.</p>
      </section>

      {mixed.length ? (
        <section className="stack" aria-labelledby="mixed">
          <h2 id="mixed">Sering tertukar</h2>
          <ul className="stack">
            {mixed.map(({ question, given, times }) => (
              <li key={question.id + given} className="panel">
                <p className="arabic-sm" lang="ar">
                  {verse(question.key).ar}
                </p>
                <p className="small">
                  <strong>{reference(question.key)}</strong>
                  {question.type === "surah"
                    ? `, tapi kamu jawab ${surahName.get(Number(given))}`
                    : `, lanjutannya tertukar dengan ${reference(given)}`}
                  {times > 1 ? ` (${times} kali)` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="stack" aria-labelledby="badges">
        <h2 id="badges">Lencana</h2>
        <ul className="grid">
          {p.badges.map((b) => {
            const earned = b.now >= b.goal;
            return (
              <li key={b.id} className="panel row">
                <span className="medal" data-on={earned}>
                  {earned ? <Sparkles size={20} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
                </span>
                <div>
                  <p className="strong">{b.name}</p>
                  <p className="small muted">
                    {b.how}. {earned ? "Sudah didapat" : `${b.now} dari ${b.goal}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="stack" aria-labelledby="map">
        <div>
          <h2 id="map">Peta Juz 30</h2>
          <p className="small muted">Soal yang sudah kamu jawab benar tanpa bantuan.</p>
        </div>
        <ul className="grid two">
          {p.surahs.map((s) => (
            <li key={s.n} className="panel">
              <div className="row between small">
                <span className="cut">{s.name}</span>
                <span className="muted">
                  {s.known}/{s.total}
                </span>
              </div>
              <div className="bar thin" aria-hidden="true" style={{ marginTop: "0.5rem" }}>
                <span style={{ width: `${(100 * s.known) / s.total}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <footer className="row wrap">
        <a className="quiet" href="/sumber.html">
          Sumber teks
        </a>
        <a className="quiet" href="/privasi.html">
          Privasi
        </a>
      </footer>
    </div>
  );
}
