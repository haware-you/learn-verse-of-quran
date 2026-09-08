"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";

/**
 * The prologue.
 *
 * A full-screen intro shown on top of the dashboard on EVERY load — deliberately not
 * dismissed-once, so it greets you each time you open the app. It is an overlay, not a
 * route, so nothing about the dashboard's data loading changes; the page renders behind
 * it and is revealed when the prologue leaves.
 *
 * The motion is parallax driven by the overlay's own scroll: three layers translate at
 * different rates as you scroll from the first panel to the second. Anyone who has asked
 * the OS to reduce motion gets a static version — every layer still shows, nothing moves.
 *
 * It never traps: a Skip control sits top-right, Escape dismisses, and the Begin button
 * at the end does too. Dismissal is per-page-view state only; refreshing brings it back.
 */
export function Prologue() {
  const [progress, setProgress] = useState(0); // 0 → 1 across the scroll range
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const scrollerRef = useRef<HTMLDivElement>(null);
  const raf = useRef<number | null>(null);

  const dismiss = useCallback(() => {
    document.body.style.overflow = "";
    setLeaving(true);
    // Match the CSS transition below before unmounting, so it animates out.
    window.setTimeout(() => setGone(true), 620);
  }, []);

  useEffect(() => {
    // Always open on the first panel — the browser can otherwise restore the inner
    // scroller's position from a previous same-tab visit and drop you at the end.
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;

    // Lock the page behind us while the prologue is up.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [dismiss]);

  const onScroll = () => {
    if (reduced) return;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      const el = scrollerRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
    });
  };

  if (gone) return null;

  // Layer transforms. The calligraphy drifts slowest and fades; the copy rises faster.
  const back = reduced ? 0 : progress * -120;
  const mid = reduced ? 0 : progress * -60;
  const calOpacity = 0.14 - progress * 0.1;

  return (
    <div
      aria-label="Welcome"
      className="fixed inset-0 z-[60] transition-[opacity,transform] duration-[600ms] ease-out"
      style={{
        background: "var(--bg)",
        opacity: leaving ? 0 : 1,
        transform: leaving ? "translateY(-2%)" : "none",
      }}
    >
      {/* Skip — never trap the reader. */}
      <button
        onClick={dismiss}
        className="absolute right-5 top-5 z-10 rounded-full px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-70"
        style={{ color: "var(--fg-subtle)" }}
      >
        Skip
      </button>

      {/* Back layer: the first word revealed, in calligraphy, behind everything. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center"
        style={{ transform: `translateY(${back}px)` }}
      >
        <span
          lang="ar"
          className="calligraphy select-none leading-none"
          style={{
            fontSize: "min(48vw, 32rem)",
            color: "var(--fg)",
            opacity: Math.max(0, calOpacity),
          }}
        >
          اقْرَأْ
        </span>
      </div>

      {/* The scroller — its own scroll drives the parallax. */}
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="relative h-full overflow-y-auto"
      >
        {/* Panel one ---------------------------------------------------- */}
        <section className="flex min-h-full flex-col items-center justify-center px-6 text-center">
          <div style={{ transform: `translateY(${mid}px)` }}>
            <p
              className="text-[11px] font-medium uppercase tracking-[0.18em]"
              style={{ color: "var(--fg-subtle)" }}
            >
              The first word revealed was a command
            </p>
            <h1 className="display mt-4 text-[64px] leading-[0.95] sm:text-[88px]">Read.</h1>
            <p
              className="mx-auto mt-5 max-w-md text-sm leading-relaxed"
              style={{ color: "var(--fg-muted)" }}
            >
              Not to finish, but to understand. One passage, worked through slowly, outlasts a
              hundred read in passing.
            </p>
          </div>

          <div
            className="mt-16 flex flex-col items-center gap-1 text-xs"
            style={{ color: "var(--fg-subtle)", opacity: 1 - progress * 2 }}
          >
            <span>Scroll</span>
            <ChevronDown className="h-4 w-4 animate-bounce" aria-hidden="true" />
          </div>
        </section>

        {/* Panel two ---------------------------------------------------- */}
        <section className="flex min-h-full flex-col items-center justify-center px-6 text-center">
          <div className="max-w-lg" style={{ transform: `translateY(${mid * -1}px)` }}>
            <h2 className="display text-[32px] leading-tight sm:text-[40px]">
              Here you write first.
            </h2>
            <p
              className="mx-auto mt-5 max-w-md text-sm leading-relaxed"
              style={{ color: "var(--fg-muted)" }}
            >
              The roots, the reason a word was chosen, the occasion, the meaning — in your own
              hand, before a single answer is shown. Only then does the lexicon, the asbab and
              the tafsir appear. Recognition is not understanding; recall is.
            </p>
            <p className="quote mt-6 text-base" style={{ color: "var(--fg)" }}>
              Five honest minutes here beat an hour of skimming.
            </p>

            <button
              onClick={dismiss}
              className="mt-10 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: "var(--ink)", color: "var(--ink-fg)" }}
            >
              Begin studying
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
