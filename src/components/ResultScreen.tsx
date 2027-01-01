import { Star } from "lucide-react";
import { useEffect, useRef } from "react";
import { feel } from "../lib/feel.ts";
import { sparks } from "../lib/motion.ts";
import { nextKey, questionById, reference, surahName, verse, wordOf } from "../lib/content.ts";
import { progress, wordProgress, type GameState, type Result, type Scope } from "../lib/game.ts";
import { localDay } from "../lib/storage.ts";
import { CountUp } from "./CountUp.tsx";
import { Guide } from "./Guide.tsx";
import { Lantern } from "./Lantern.tsx";
import { hintDue, SaveHint } from "./SaveHint.tsx";
import { WordBar } from "./WordsScreen.tsx";

/** When star n lands, in milliseconds. */
const landsAt = (n: number) => 120 + n * 260;

const COLOURS = ["var(--sun)", "var(--patch)", "var(--felt)"];

export function ResultScreen({
  result,
  state,
  scope,
  onAgain,
  onHome,
  onSave,
}: {
  result: Result;
  state: GameState;
  scope: Scope;
  onAgain: () => void;
  onHome: () => void;
  /** Null when there is a backup already, or none to be had. */
  onSave: (() => void) | null;
}) {
  const p = progress(state, localDay());
  const words = scope.mode === "meaning" ? wordProgress(state, localDay(), scope.surah) : null;
  const party = result.stars === 3 || result.leveledUp || result.goalReached;
  const title = result.leveledUp
    ? `Naik ke level ${p.level.level}!`
    : result.goalReached
      ? "Target hari ini beres!"
      : "Sesi selesai";

  const stars = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timers = [1, 2, 3].filter((n) => n <= result.stars).map((n) =>
      setTimeout(() => {
        sparks(stars.current?.children[n - 1], n === 3 ? 16 : 10, n === 3 ? 92 : 62);
        feel.tap();
      }, landsAt(n)),
    );
    return () => timers.forEach(clearTimeout);
  }, [result]);

  return (
    <div className="screen with-bar stack gap-l">
      {party ? (
        <div className="scraps" aria-hidden="true">
          {Array.from({ length: 22 }, (_, i) => (
            <i
              key={i}
              style={{ left: `${(i * 37) % 100}%`, background: COLOURS[i % 3], animationDelay: `${(i * 97) % 900}ms` }}
            />
          ))}
        </div>
      ) : null}

      <section className="center stack">
        <div ref={stars} className="row middle" role="img" aria-label={`${result.stars} dari 3 bintang`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`sunny ${n <= result.stars ? "slam" : "pop"}`} style={{ animationDelay: `${landsAt(n) - 220}ms` }} aria-hidden="true">
              <Star
                size={n === 2 ? 76 : 58}
                strokeWidth={1.5}
                fill={n <= result.stars ? "currentColor" : "none"}
                opacity={n <= result.stars ? 1 : 0.5}
              />
            </span>
          ))}
        </div>
        <div className="row middle">
          <Guide pose={result.stars === 3 ? "happy" : "calm"} size={132} />
        </div>
        <h1>{title}</h1>
        <p className="display sunny" style={{ fontSize: "1.25rem" }}>
          +<CountUp to={result.points} delay={900} /> poin
        </p>
        <p className="soft">
          {result.correct} dari {result.total} benar, kombo {result.bestCombo}, {result.hints ? `pakai ${result.hints} petunjuk` : "tanpa petunjuk"}
        </p>
      </section>

      {words ? <WordBar known={words.known} total={words.total} surah={scope.surah} /> : (
      <section className="felt stitched stack" aria-labelledby="light">
        <h2 id="light">Lentera di sesi ini</h2>
        <ul className="grid three center cascade">
          {result.lanterns.map(({ surah, gained }) => {
            const s = p.surahs.find((x) => x.n === surah)!;
            return (
              <li key={surah} className="small">
                <div className="row middle" style={{ background: "var(--denim)", borderRadius: 16, padding: "0.5rem" }}>
                  <Lantern from={(s.lit - gained) / s.total} fill={s.lit / s.total} strong={s.strong === s.total} size={44} />
                </div>
                <p className="strong">{surahName.get(surah)}</p>
                <p className="muted">{gained > 0 ? `+${gained}, ` : ""}{s.lit}/{s.total}</p>
              </li>
            );
          })}
        </ul>
      </section>
      )}

      {result.missed.length ? (
        <section className="stack" aria-labelledby="missed" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
          <div>
            <h2 id="missed">Baca lagi, yuk</h2>
            <p className="soft small">Besok soal ini muncul lagi.</p>
          </div>
          <ul className="stack cascade" style={{ "--gap": "0.75rem" } as React.CSSProperties}>
            {result.missed.map(({ id, type, key }) => (
              <li key={id} className="sheet">
                <p className="small strong">{reference(key)}</p>
                <p className="arabic-sm" lang="ar">
                  {type === "mean" ? wordOf(questionById.get(id)!) : verse(key).ar}
                </p>
                <p className={type === "mean" ? "strong" : "small muted"}>{type === "mean" ? questionById.get(id)!.word!.meaning : verse(key).id}</p>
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

      {onSave && hintDue(state.rounds) ? <SaveHint onSave={onSave} /> : null}

      <div className="actions" data-tone="plain">
        <div className="stack">
          <button type="button" className="btn" onClick={onAgain}>
            Main lagi
          </button>
          <button type="button" className="quiet full" onClick={onHome}>
            Udahan dulu
          </button>
        </div>
      </div>
    </div>
  );
}
