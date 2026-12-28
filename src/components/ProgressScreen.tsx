import { Lock, Sparkles } from "lucide-react";
import { reference, surahName, verse, wordOf } from "../lib/content.ts";
import { mixUps, progress, type GameState } from "../lib/game.ts";
import { localDay } from "../lib/storage.ts";

export function ProgressScreen({ state }: { state: GameState }) {
  const p = progress(state, localDay());
  const mixed = mixUps(state);
  const badges = [...p.badges].sort((a, b) => Number(b.now >= b.goal) - Number(a.now >= a.goal));
  const earned = badges.filter((b) => b.now >= b.goal).length;

  return (
    <div className="stack gap-l cascade">
      <h1>Progres</h1>
      <section className="felt sun stitched stack" aria-label="Level" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <div className="row between">
          <h2>Level {p.level.level}</h2>
          <p className="strong">{state.points} poin</p>
        </div>
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${(100 * p.level.into) / p.level.size}%` }} />
        </div>
        <p className="small">
          {p.level.toNext} poin lagi buat naik ke level {p.level.level + 1}. Bulan ini kamu udah main {p.daysThisMonth} hari.
        </p>
      </section>

      {mixed.length ? (
        <section className="stack" aria-labelledby="mixed" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
          <h2 id="mixed">Sering ketuker nih</h2>
          <ul className="stack cascade" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
            {mixed.map(({ question, given, times }) => (
              <li key={question.id + given} className="sheet">
                <p className="arabic-sm" lang="ar">
                  {question.type === "mean" ? wordOf(question) : verse(question.key).ar}
                </p>
                <p className="small">
                  <strong>{reference(question.key)}</strong>
                  {question.type === "mean"
                    ? `, artinya ${question.word!.meaning}, tapi kamu jawabnya ${given}`
                    : question.type === "surah"
                    ? `, tapi kamu jawabnya ${surahName.get(Number(given))}`
                    : `, lanjutannya tertukar dengan ${reference(given)}`}
                  {times > 1 ? ` (${times} kali)` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="stack" aria-labelledby="badges" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
        <div className="row between">
          <h2 id="badges">Lencana</h2>
          <p className="soft">
            {earned} dari {badges.length}
          </p>
        </div>
        <ul className="stack cascade pair" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
          {badges.map((b) => {
            const has = b.now >= b.goal;
            return (
              <li key={b.id} className={has ? "felt row" : "tonal row"}>
                <span className="medal" data-on={has}>
                  {has ? <Sparkles size={22} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
                </span>
                <div>
                  <h3>{b.name}</h3>
                  <p className={has ? "small muted" : "small soft"}>
                    {b.how}. {has ? "Udah dapat" : `${b.now} dari ${b.goal}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
