import { Check } from "lucide-react";
import { useState } from "react";
import { PATH, surahName } from "../lib/content.ts";
import { GOALS } from "../lib/rules.ts";

/** Shared by onboarding and settings, so the two can never offer different things. */

const upTo = (n: number) => PATH.slice(0, PATH.indexOf(n) + 1);
const PRESETS = [
  { label: "Belum ada", detail: "Kita mulai dari An-Nas", surahs: [] as number[] },
  { label: "An-Nas sampai Al-Fil", detail: "10 surah terakhir", surahs: upTo(105) },
  { label: "An-Nas sampai Ad-Duhaa", detail: "22 surah", surahs: upTo(93) },
  { label: "Semua Juz 30", detail: "37 surah", surahs: upTo(78) },
  { label: "Juz 29 dan 30", detail: "48 surah", surahs: PATH },
];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

export function KnownPicker({ known, onKnown }: { known: number[] | null; onKnown: (k: number[]) => void }) {
  const [custom, setCustom] = useState(known !== null && !PRESETS.some((p) => same(p.surahs, known)));
  return (
    <div className="stack cascade" style={{ "--gap": "0.625rem" } as React.CSSProperties}>
      {PRESETS.map((p) => (
        <button
          key={p.label}
          type="button"
          className="option"
          aria-pressed={!custom && known !== null && same(p.surahs, known)}
          onClick={() => {
            setCustom(false);
            onKnown([...p.surahs]);
          }}
        >
          <span className="tick">{!custom && known && same(p.surahs, known) ? <Check size={16} /> : null}</span>
          <span className="grow">
            {p.label}
            <span className="small muted" style={{ display: "block", fontWeight: 400 }}>
              {p.detail}
            </span>
          </span>
        </button>
      ))}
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
        <span className="grow">Pilih sendiri</span>
      </button>
      {custom ? (
        <ul className="grid two cascade" aria-label="Surah yang udah hafal">
          {PATH.map((n) => {
            const on = known?.includes(n) ?? false;
            return (
              <li key={n}>
                <button
                  type="button"
                  className="option small"
                  style={{ padding: "0.25rem 0.625rem", minHeight: 52, gap: "0.5rem" }}
                  aria-pressed={on}
                  onClick={() => onKnown(on ? known!.filter((x) => x !== n) : [...(known ?? []), n])}
                >
                  <span className="tick">{on ? <Check size={16} /> : null}</span>
                  <span className="grow">{surahName.get(n)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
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
          <span className="small muted">{g} ronde sehari</span>
        </button>
      ))}
    </div>
  );
}
