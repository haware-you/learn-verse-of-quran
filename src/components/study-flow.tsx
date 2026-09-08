"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, X, ChevronDown, Loader2, Sparkles, AlertTriangle, BookOpen } from "lucide-react";
import type { QuizWord } from "@/lib/quiz";
import type { ThemeIcon } from "@/lib/theme-tokens";
import { ThemeBadge, themeVar } from "./theme-visual";
import {
  submitRootAnswers,
  submitContext,
  submitAsbab,
  submitReflection,
  type RootReveal,
  type FinishResult,
} from "@/app/actions";

type Verse = { ayah: number; ar: string; id: string; en: string };

type Props = {
  sessionId: string;
  theme: { id: string; name: string; icon: ThemeIcon };
  passage: {
    surah: number;
    surahName: string;
    surahNameArabic: string;
    ayahStart: number;
    ayahEnd: number;
    focusAyah: number;
    verses: Verse[];
    note: string;
  };
  quizWords: QuizWord[];
  hasAsbab: boolean;
  isReview: boolean;
  previousThemeId: string | null;
  alreadyCompleted: boolean;
};

export function StudyFlow(props: Props) {
  const { sessionId, theme, passage, quizWords, hasAsbab, isReview, previousThemeId } = props;
  const tc = themeVar(theme.id);

  const [rootInputs, setRootInputs] = useState(
    quizWords.map((w) => ({ position: w.position, ayah: w.ayah, form: w.form, root: "", meaning: "" })),
  );
  const [reveals, setReveals] = useState<RootReveal[] | null>(null);

  const [contextNote, setContextNote] = useState("");
  const [contextDone, setContextDone] = useState(false);

  const [asbabNote, setAsbabNote] = useState("");
  const [asbabReveal, setAsbabReveal] = useState<{ ayah: number; text: string }[] | null>(null);

  const [messageWisdom, setMessageWisdom] = useState("");
  const [correlation, setCorrelation] = useState("");
  const [application, setApplication] = useState("");
  const [finish, setFinish] = useState<FinishResult | null>(null);

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const ref = `${passage.surahName} ${passage.surah}:${passage.ayahStart}${
    passage.ayahEnd !== passage.ayahStart ? `–${passage.ayahEnd}` : ""
  }`;

  const run = (fn: () => Promise<void>) => {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  };

  const rootsDone = reveals !== null;
  const asbabDone = !hasAsbab || asbabReveal !== null;
  const canFinish = messageWisdom.trim() && correlation.trim() && application.trim();

  return (
    <div className="themed space-y-5" style={{ ["--theme-color" as string]: tc }}>
      {/* Header ------------------------------------------------------------ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <ThemeBadge id={theme.id} name={theme.name} icon={theme.icon} />
          <h1 className="text-xl font-semibold tracking-tight">{ref}</h1>
          {passage.note && (
            <p className="text-sm" style={{ color: "var(--fg-muted)" }}>
              {passage.note}
            </p>
          )}
        </div>
        <div className="text-right">
          <div className="arabic-sm text-lg">{passage.surahNameArabic}</div>
        </div>
      </div>

      {isReview && (
        <div
          className="rounded-lg border px-3 py-2 text-xs"
          style={{ borderColor: "var(--border-strong)", color: "var(--fg-muted)" }}
        >
          You have studied this passage before
          {previousThemeId && previousThemeId !== theme.id ? (
            <>
              {" "}
              — last time under <strong>{previousThemeId}</strong>. Same passage, different lens.
            </>
          ) : (
            "."
          )}
        </div>
      )}

      {error && (
        <div
          className="rounded-lg border px-3 py-2 text-sm"
          style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
        >
          {error}
        </div>
      )}

      {/* Stage 0 — Read ---------------------------------------------------- */}
      <Stage n={0} title="Read the passage" state="open">
        <div className="space-y-1">
          {passage.verses.map((v) => {
            const isFocus = v.ayah === passage.focusAyah;
            return (
              <div
                key={v.ayah}
                className={`rounded-lg px-3 py-3 ${isFocus ? "ayah-focus" : ""}`}
                style={isFocus ? undefined : { opacity: 0.72 }}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums"
                    style={{
                      background: isFocus ? `color-mix(in srgb, ${tc} 16%, transparent)` : "var(--bg-sunken)",
                      color: isFocus ? tc : "var(--fg-subtle)",
                    }}
                  >
                    {passage.surah}:{v.ayah}
                  </span>
                  {isFocus && (
                    <span className="text-[10px] font-medium uppercase tracking-wide" style={{ color: tc }}>
                      Focus verse
                    </span>
                  )}
                </div>
                <p className="arabic">{v.ar}</p>
                <p className="mt-2 text-sm leading-relaxed">{v.id}</p>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--fg-muted)" }}>
                  {v.en}
                </p>
              </div>
            );
          })}
        </div>
      </Stage>

      {/* Stage 1 — Root work ----------------------------------------------- */}
      <Stage
        n={1}
        title="Find the roots"
        subtitle="Work out the three-letter root of each word and what that root family means. Look it up — that is the exercise."
        state="open"
      >
        <div className="space-y-3">
          {quizWords.map((w, i) => {
            const reveal = reveals?.find((r) => r.position === w.position && r.form === w.form);
            return (
              <div
                key={`${w.ayah}-${w.position}`}
                className="rounded-lg border p-3"
                style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="arabic-sm text-3xl">{w.form}</p>
                  <span className="text-[11px]" style={{ color: "var(--fg-subtle)" }}>
                    word {w.position} of {passage.surah}:{w.ayah}
                    {w.fromContext && " · from the surrounding passage"}
                  </span>
                </div>

                {!rootsDone ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,180px)_1fr]">
                    <input
                      className="arabic-sm rounded-md border px-2 py-1.5 text-lg"
                      style={{ background: "var(--bg)", borderColor: "var(--border-strong)" }}
                      placeholder="الجذر"
                      dir="rtl"
                      value={rootInputs[i]?.root ?? ""}
                      onChange={(e) =>
                        setRootInputs((prev) =>
                          prev.map((p, j) => (j === i ? { ...p, root: e.target.value } : p)),
                        )
                      }
                    />
                    <input
                      className="rounded-md border px-2 py-1.5 text-sm"
                      style={{ background: "var(--bg)", borderColor: "var(--border-strong)" }}
                      placeholder="What does this root mean?"
                      value={rootInputs[i]?.meaning ?? ""}
                      onChange={(e) =>
                        setRootInputs((prev) =>
                          prev.map((p, j) => (j === i ? { ...p, meaning: e.target.value } : p)),
                        )
                      }
                    />
                  </div>
                ) : (
                  reveal && <RootRevealView reveal={reveal} />
                )}
              </div>
            );
          })}

          {!rootsDone && (
            <div className="flex items-center gap-3">
              <ActionButton
                pending={pending}
                tc={tc}
                onClick={() =>
                  run(async () => {
                    const res = await submitRootAnswers(sessionId, rootInputs);
                    setReveals(res);
                  })
                }
              >
                Check my answers
              </ActionButton>
              <span className="text-xs" style={{ color: "var(--fg-subtle)" }}>
                Type the root in Arabic. Hamza spelling is not marked strictly.
              </span>
            </div>
          )}
        </div>
      </Stage>

      {/* Stage 2 — Context -------------------------------------------------- */}
      {rootsDone && (
        <Stage
          n={2}
          title="Why these words, here?"
          subtitle="Given what the roots mean, why was each word chosen for this verse rather than a near-synonym? What does it add?"
          state="open"
        >
          {!contextDone ? (
            <div className="space-y-3">
              <Textarea value={contextNote} onChange={setContextNote} rows={4} placeholder="Write your thinking…" />
              <ActionButton
                pending={pending}
                tc={tc}
                disabled={!contextNote.trim()}
                onClick={() =>
                  run(async () => {
                    await submitContext(sessionId, contextNote);
                    setContextDone(true);
                  })
                }
              >
                Save and continue
              </ActionButton>
            </div>
          ) : (
            <SavedNote text={contextNote} />
          )}
        </Stage>
      )}

      {/* Stage 3 — Asbab al-Nuzul (conditional) ----------------------------- */}
      {rootsDone && contextDone && hasAsbab && (
        <Stage
          n={3}
          title="Occasion of revelation"
          subtitle="This passage has a recorded asbab al-nuzul. Research it: what happened, who was involved, and how does knowing it change your reading?"
          state="open"
        >
          {!asbabReveal ? (
            <div className="space-y-3">
              <Textarea value={asbabNote} onChange={setAsbabNote} rows={4} placeholder="What did you find?" />
              <ActionButton
                pending={pending}
                tc={tc}
                disabled={!asbabNote.trim()}
                onClick={() =>
                  run(async () => {
                    const res = await submitAsbab(sessionId, asbabNote);
                    setAsbabReveal(res);
                  })
                }
              >
                Submit and compare
              </ActionButton>
            </div>
          ) : (
            <div className="space-y-3">
              <SavedNote text={asbabNote} />
              {asbabReveal.map((a) => (
                <Source key={a.ayah} label={`al-Wahidi — on ${passage.surah}:${a.ayah}`} text={a.text} />
              ))}
            </div>
          )}
        </Stage>
      )}

      {/* Stage 4 — Re-explain ------------------------------------------------ */}
      {rootsDone && contextDone && asbabDone && (
        <Stage
          n={4}
          title="Explain it back"
          subtitle="In your own words, without looking anything up."
          state="open"
        >
          {!finish ? (
            <div className="space-y-4">
              <Field label="1. What message or wisdom can be understood?">
                <Textarea value={messageWisdom} onChange={setMessageWisdom} rows={4} />
              </Field>
              <Field label="2. Correlation with other verses, or with historical events">
                <Textarea value={correlation} onChange={setCorrelation} rows={4} />
              </Field>
              <Field label="3. How would you apply this in real life?">
                <Textarea value={application} onChange={setApplication} rows={4} />
              </Field>
              <ActionButton
                pending={pending}
                tc={tc}
                disabled={!canFinish}
                onClick={() =>
                  run(async () => {
                    const res = await submitReflection(sessionId, {
                      messageWisdom,
                      correlation,
                      application,
                    });
                    setFinish(res);
                  })
                }
              >
                Finish and reveal the tafsir
              </ActionButton>
            </div>
          ) : (
            <FinishView result={finish} tc={tc} />
          )}
        </Stage>
      )}

      {finish && (
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/"
            className="rounded-md px-4 py-2 text-sm font-medium text-white"
            style={{ background: tc }}
          >
            Study another passage
          </Link>
          <Link
            href="/journal"
            className="rounded-md border px-4 py-2 text-sm font-medium"
            style={{ borderColor: "var(--border-strong)" }}
          >
            View journal
          </Link>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function Stage({
  n,
  title,
  subtitle,
  children,
}: {
  n: number;
  title: string;
  subtitle?: string;
  state: "open" | "locked";
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-xl border p-4"
      style={{ borderColor: "var(--border)", background: "var(--bg-raised)" }}
    >
      <div className="mb-3 flex items-start gap-3">
        <span
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
          style={{
            background: "color-mix(in srgb, var(--theme-color) 16%, transparent)",
            color: "var(--theme-color)",
          }}
        >
          {n}
        </span>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && (
            <p className="max-w-2xl text-xs leading-relaxed" style={{ color: "var(--fg-muted)" }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="pl-0 sm:pl-9">{children}</div>
    </section>
  );
}

function RootRevealView({ reveal }: { reveal: RootReveal }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
          style={{
            color: reveal.isCorrect ? "var(--ok)" : "var(--danger)",
            background: `color-mix(in srgb, ${reveal.isCorrect ? "var(--ok)" : "var(--danger)"} 12%, transparent)`,
          }}
        >
          {reveal.isCorrect ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
          {reveal.isCorrect ? "Correct" : "Not quite"}
        </span>
        <span className="arabic-sm text-xl">{reveal.expectedRoot}</span>
        {!reveal.isCorrect && reveal.userRoot && (
          <span className="text-xs" style={{ color: "var(--fg-subtle)" }}>
            you wrote <span className="arabic-sm">{reveal.userRoot}</span>
          </span>
        )}
        <span className="text-[11px]" style={{ color: "var(--fg-subtle)" }}>
          · {reveal.quranFrequency}× in the Qur&apos;an · {reveal.distinctForms} distinct forms
        </span>
      </div>

      {reveal.forms.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {reveal.forms.slice(0, 8).map((f) => (
            <span
              key={f.form}
              className="arabic-sm rounded px-1.5 py-0.5 text-sm"
              style={{ background: "var(--bg-sunken)" }}
            >
              {f.form}
              <span className="ml-1 text-[10px] tabular-nums" style={{ color: "var(--fg-subtle)" }}>
                {f.count}
              </span>
            </span>
          ))}
        </div>
      )}

      {reveal.lane ? (
        <div>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1 text-xs font-medium underline"
            style={{ color: "var(--fg-muted)" }}
          >
            <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
            {open ? "Hide" : "Show"} Lane&apos;s Lexicon entry
          </button>
          {open && (
            <div
              className="mt-2 max-h-72 overflow-y-auto rounded-md border p-3 text-xs leading-relaxed"
              style={{ borderColor: "var(--border)", background: "var(--bg-sunken)" }}
            >
              <p className="mb-2 font-medium" style={{ color: "var(--fg-subtle)" }}>
                Lane&apos;s Lexicon
              </p>
              <p className="whitespace-pre-wrap">{reveal.lane}</p>
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-md border px-3 py-2 text-xs"
          style={{ borderColor: "var(--border)", color: "var(--fg-muted)" }}
        >
          <p className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3 w-3" />
            No lexicon entry for this root
          </p>
          {reveal.machineSummary && (
            <p className="mt-1.5">
              <span style={{ color: "var(--fg-subtle)" }}>Machine-generated gloss (not lexicography): </span>
              {reveal.machineSummary}
            </p>
          )}
        </div>
      )}

      {reveal.occurrences.length > 0 && (
        <p className="text-[11px]" style={{ color: "var(--fg-subtle)" }}>
          Also appears at{" "}
          {reveal.occurrences.map((o, i) => (
            <span key={`${o.s}-${o.a}-${i}`}>
              {i > 0 && ", "}
              {o.s}:{o.a}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function FinishView({ result, tc }: { result: FinishResult; tc: string }) {
  return (
    <div className="space-y-4">
      {/* Primary sources come FIRST and always — generated feedback never replaces them. */}
      <div className="space-y-3">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
          <BookOpen className="h-3.5 w-3.5" /> Tafsir
        </h3>
        {result.tafsir.length ? (
          result.tafsir.map((t) => <Source key={t.slug} label={`${t.name} (${t.lang})`} text={t.text} />)
        ) : (
          <p className="text-sm" style={{ color: "var(--fg-muted)" }}>
            No tafsir available for this ayah.
          </p>
        )}
      </div>

      {result.feedback && (
        <div
          className="rounded-lg border p-3"
          style={{ borderColor: tc, background: `color-mix(in srgb, ${tc} 6%, transparent)` }}
        >
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: tc }}>
            <Sparkles className="h-3.5 w-3.5" /> Feedback on your reflection
          </h3>

          {result.feedback.affirmed.length > 0 && (
            <FeedbackList title="What you got" items={result.feedback.affirmed} />
          )}
          {result.feedback.missed.length > 0 && (
            <FeedbackList title="What the tafsir also raises" items={result.feedback.missed} />
          )}
          <p className="mt-2 text-sm leading-relaxed">{result.feedback.applicationNote}</p>
          <p className="mt-3 text-sm font-medium leading-relaxed">
            To sit with: {result.feedback.followUpQuestion}
          </p>
          {result.feedback.scholarNote && (
            <p
              className="mt-3 rounded-md px-2.5 py-2 text-xs"
              style={{ background: "var(--bg-sunken)", color: "var(--fg-muted)" }}
            >
              <AlertTriangle className="mr-1 inline h-3 w-3" />
              {result.feedback.scholarNote}
            </p>
          )}
          <p className="mt-3 text-[11px]" style={{ color: "var(--fg-subtle)" }}>
            Generated from the tafsir shown above. It is a study prompt, not a source — and never a ruling.
          </p>
        </div>
      )}

      {result.feedbackError && (
        <p
          className="rounded-lg border px-3 py-2 text-xs"
          style={{ borderColor: "var(--border)", color: "var(--fg-muted)" }}
        >
          Your session is saved and complete. Feedback was unavailable: {result.feedbackError}
        </p>
      )}
    </div>
  );
}

function FeedbackList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-2">
      <p className="text-[11px] font-medium uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
        {title}
      </p>
      <ul className="mt-1 space-y-1">
        {items.map((it, i) => (
          <li key={i} className="text-sm leading-relaxed">
            • {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Source({ label, text }: { label: string; text: string }) {
  return (
    <details
      className="rounded-md border"
      style={{ borderColor: "var(--border)", background: "var(--bg-sunken)" }}
      open
    >
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium" style={{ color: "var(--fg-muted)" }}>
        {label}
      </summary>
      <div className="max-h-80 overflow-y-auto px-3 pb-3 text-sm leading-relaxed">
        <p className="whitespace-pre-wrap">{text}</p>
      </div>
    </details>
  );
}

function SavedNote({ text }: { text: string }) {
  return (
    <div
      className="rounded-md border px-3 py-2 text-sm leading-relaxed"
      style={{ borderColor: "var(--border)", background: "var(--bg-sunken)" }}
    >
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide" style={{ color: "var(--fg-subtle)" }}>
        Your answer
      </p>
      <p className="whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

function Textarea({
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      className="w-full resize-y rounded-md border px-3 py-2 text-sm leading-relaxed"
      style={{ background: "var(--bg)", borderColor: "var(--border-strong)" }}
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function ActionButton({
  children,
  onClick,
  pending,
  disabled,
  tc,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending: boolean;
  disabled?: boolean;
  tc: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={pending || disabled}
      className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-45"
      style={{ background: tc }}
    >
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
