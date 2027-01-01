import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { JUZ, PATH, surahName } from "../lib/content.ts";
import { GOALS } from "../lib/rules.ts";

/** Shared by onboarding and settings, so the two can never offer different things. */

const upTo = (n: number) => PATH.slice(0, PATH.indexOf(n) + 1);
const through = (n: number) => `Sampai ${surahName.get(n)}`;
/** Half a juz ends where its hizb does: Al-A'la (87) in Juz 30, Al-Jinn (72) in Juz 29. */
const PRESETS = [
  { label: "Belum ada", detail: "Mulai dari An-Nas", surahs: [] as number[] },
  { label: "10 surah", detail: through(105), surahs: upTo(105) },
  { label: "Setengah juz", detail: through(87), surahs: upTo(87) },
  { label: "Juz 30 saja", detail: "1 juz", surahs: upTo(78) },
  { label: "Juz 29 saja", detail: "1 juz", surahs: JUZ.find((j) => j.juz === 29)!.surahs },
  { label: "1,5 juz", detail: through(72), surahs: upTo(72) },
  { label: "2 juz", detail: "Juz 29 dan 30", surahs: upTo(67) },
  { label: "3 juz", detail: "Juz 28 sampai 30", surahs: upTo(58) },
  { label: "5 juz", detail: "Juz 26 sampai 30", surahs: PATH },
];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

export function KnownPicker({ known, onKnown }: { known: number[] | null; onKnown: (k: number[]) => void }) {
  const [custom, setCustom] = useState(known !== null && !PRESETS.some((p) => same(p.surahs, known)));
  return (
    <div className="stack" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
      <div className="grid two cascade">
        {PRESETS.map((p) => {
          const on = !custom && known !== null && same(p.surahs, known);
          return (
            <button
              key={p.label}
              type="button"
              className="option"
              aria-pressed={on}
              onClick={() => {
                setCustom(false);
                onKnown([...p.surahs]);
              }}
            >
              <span className="tick">{on ? <Check size={16} /> : null}</span>
              <span className="grow">
                {p.label}
                <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
                  {p.detail}
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="option"
          aria-pressed={custom}
          aria-expanded={custom}
          onClick={() => {
            setCustom(true);
            onKnown(known ?? []);
          }}
        >
          <span className="tick">{custom ? <Check size={16} /> : null}</span>
          <span className="grow">
            Pilih sendiri
            <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
              Per juz atau surah
            </span>
          </span>
        </button>
      </div>
      {custom ? JUZ.map((j) => <JuzGroup key={j.juz} {...j} known={known ?? []} onKnown={onKnown} />) : null}
    </div>
  );
}

/** One juz in the custom list: take it whole, or open it and pick surahs. */
function JuzGroup({ juz, surahs, known, onKnown }: { juz: number; surahs: number[]; known: number[]; onKnown: (k: number[]) => void }) {
  const count = surahs.filter((n) => known.includes(n)).length;
  const all = count === surahs.length;
  const others = known.filter((n) => !surahs.includes(n));
  return (
    <details>
      <summary>
        <span>
          <span className="strong">Juz {juz}</span>
          <span className="small muted" style={{ display: "block" }}>
            {count ? `${count} dari ${surahs.length} surah dipilih` : `${surahs.length} surah`}
          </span>
        </span>
        <ChevronDown size={22} aria-hidden="true" />
      </summary>
      <div className="stack" style={{ "--gap": "0.625rem", marginTop: "0.625rem" } as React.CSSProperties}>
        <button type="button" className="quiet full" onClick={() => onKnown(all ? others : [...others, ...surahs])}>
          {all ? `Kosongkan Juz ${juz}` : `Pilih semua Juz ${juz}`}
        </button>
        <ul className="grid two" aria-label={`Surah Juz ${juz}`}>
          {surahs.map((n) => {
            const on = known.includes(n);
            return (
              <li key={n}>
                <button
                  type="button"
                  className="option small"
                  style={{ padding: "0.25rem 0.625rem", minHeight: 52, gap: "0.5rem" }}
                  aria-pressed={on}
                  onClick={() => onKnown(on ? known.filter((x) => x !== n) : [...known, n])}
                >
                  <span className="tick">{on ? <Check size={16} /> : null}</span>
                  <span className="grow">{surahName.get(n)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}

const GOAL_NAMES: Record<number, string> = { 1: "Santai", 3: "Rutin", 5: "Semangat" };

export function GoalPicker({ goal, onGoal }: { goal: number; onGoal: (g: number) => void }) {
  return (
    <div className="grid three cascade">
      {GOALS.map((g) => (
        <button key={g} type="button" className="option goal" aria-pressed={g === goal} onClick={() => onGoal(g)}>
          <span className="tick">{g === goal ? <Check size={16} /> : null}</span>
          <span>{GOAL_NAMES[g]}</span>
          <span className="small muted">{g} sesi sehari</span>
        </button>
      ))}
    </div>
  );
}
