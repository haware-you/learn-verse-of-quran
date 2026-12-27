import { useEffect, useId, useState } from "react";

/** A surah's lantern. `fill` is 0 to 1; `strong` means every question held over time. */
export function Lantern({
  fill,
  from,
  strong = false,
  size = 64,
  sway = false,
}: {
  fill: number;
  /** Start here and rise to `fill`, to show light being added. */
  from?: number;
  strong?: boolean;
  size?: number;
  sway?: boolean;
}) {
  const id = useId();
  // The first light has to be visible, or the first correct answer looks like nothing.
  const [shown, setShown] = useState(from ?? fill);
  useEffect(() => {
    const t = setTimeout(() => setShown(fill), from === undefined ? 0 : 700);
    return () => clearTimeout(t);
  }, [fill, from]);
  const h = shown > 0 ? 6 + 38 * shown : 0;
  const body = "M14 24 Q8 42 18 66 H46 Q56 42 50 24 Z";
  return (
    <svg
      className={`lantern${sway ? " sway" : ""}${from !== undefined && from < fill ? " glowing" : ""}`}
      width={size}
      height={size * 1.32}
      viewBox="0 0 64 84"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id}>
          <path d={body} />
        </clipPath>
      </defs>
      {strong ? (
        <g stroke="var(--sun)" strokeWidth="4" strokeLinecap="round">
          <path d="M0 32 -7 29M-1 48H-9M64 32 71 29M65 48H73" />
        </g>
      ) : null}
      <path d="M32 0V10" stroke="var(--felt)" strokeWidth="3" />
      <path d="M18 24 Q20 11 32 9 Q44 11 46 24 Z" fill="var(--patch)" />
      <path d={body} fill="var(--unlit)" />
      <rect className="glow" x="6" width="52" y={67 - h} height={h} fill="var(--sun)" clipPath={`url(#${id})`} />
      <path d={body} fill="none" stroke="var(--felt)" strokeWidth="3" />
      <path d="M32 27V63M22 27Q18 44 25 63M42 27Q46 44 39 63" fill="none" stroke="var(--felt)" strokeWidth="2" strokeDasharray="4 4" />
      <rect x="16" y="65" width="32" height="8" rx="4" fill="var(--patch)" />
      <path d="M32 73V82" stroke="var(--sun)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
