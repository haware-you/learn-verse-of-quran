import { Star } from "lucide-react";
import { nextKey, reference, verse } from "../lib/content.ts";
import type { Result } from "../lib/game.ts";
import { levelFor } from "../lib/rules.ts";

export function ResultScreen({
  result,
  points,
  onAgain,
  onHome,
}: {
  result: Result;
  points: number;
  onAgain: () => void;
  onHome: () => void;
}) {
  const level = levelFor(points);
  return (
    <div className="stack" style={{ "--gap": "1.5rem" } as React.CSSProperties}>
      <section className="field stack center">
        <div className="row" style={{ justifyContent: "center" }} role="img" aria-label={`${result.stars} dari 3 bintang`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className="pop" style={{ animationDelay: `${n * 140}ms` }} aria-hidden="true">
              <Star
                size={56}
                strokeWidth={1.5}
                fill={n <= result.stars ? "currentColor" : "none"}
                opacity={n <= result.stars ? 1 : 0.5}
              />
            </span>
          ))}
        </div>
        <h1>{result.leveledUp ? `Naik ke level ${level.level}` : "Putaran selesai"}</h1>
        <p className="strong">+{result.points} poin</p>
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${(100 * level.into) / level.size}%` }} />
        </div>
        <p className="small">
          Level {level.level}. {level.toNext} poin lagi ke level {level.level + 1}.
        </p>
      </section>

      <dl className="grid three center">
        {[
          ["Benar", `${result.correct}/${result.total}`],
          ["Kombo", result.bestCombo],
          ["Petunjuk", result.hints],
        ].map(([label, value]) => (
          <div key={label} className="panel">
            <dt className="small muted">{label}</dt>
            <dd className="strong" style={{ fontSize: "1.5rem" }}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="stack">
        <button type="button" className="btn" onClick={onAgain}>
          Main lagi
        </button>
        <button type="button" className="quiet" style={{ width: "100%", justifyContent: "center" }} onClick={onHome}>
          Selesai
        </button>
      </div>

      {result.missed.length ? (
        <section className="stack" aria-labelledby="missed">
          <div>
            <h2 id="missed">Baca sekali lagi</h2>
            <p className="small muted">Soal ini kembali besok.</p>
          </div>
          <ul className="stack">
            {result.missed.map(({ type, key }) => (
              <li key={type + key} className="panel">
                <p className="small strong">{reference(key)}</p>
                <p className="arabic-sm" lang="ar">
                  {verse(key).ar}
                </p>
                <p className="small muted">{verse(key).id}</p>
                {type === "next" ? (
                  <>
                    <p className="small strong" style={{ marginTop: "0.75rem" }}>
                      Lanjutannya
                    </p>
                    <p className="arabic-sm" lang="ar">
                      {verse(nextKey(key)).ar}
                    </p>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
