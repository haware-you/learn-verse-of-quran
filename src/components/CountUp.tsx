import { useEffect, useState } from "react";

/** Counts up to a number. Screen readers get the final value at once. */
export function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (still) return setN(to);
    let frame = 0;
    const start = performance.now() + delay;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 600));
      setN(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, delay, still]);
  return (
    <>
      <span aria-hidden="true">{n}</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
