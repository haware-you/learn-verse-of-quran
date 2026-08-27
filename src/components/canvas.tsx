import type { ReactNode } from "react";

/**
 * The split canvas.
 *
 * Structure comes from the tonal seam between two grounds — `--bg` on the primary
 * column, `--bg-raised` on the rail — not from cards floating on grey. That is why
 * neither column takes a radius, a shadow, or a border beyond the single hairline on
 * the seam itself.
 *
 * The rail is always SECONDARY. Below `lg` it unstacks underneath the primary column,
 * and the seam becomes a horizontal rule; a viewport that can only show one column
 * shows the primary one.
 */
export function SplitCanvas({ children, rail }: { children: ReactNode; rail?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col lg:flex-row">
      <div className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">{children}</div>

      {rail ? (
        <aside
          className="w-full shrink-0 border-t px-5 py-8 md:px-8 lg:w-[380px] lg:border-l lg:border-t-0 lg:py-10 xl:w-[420px]"
          style={{ background: "var(--bg-raised)", borderColor: "var(--border)" }}
        >
          {rail}
        </aside>
      ) : null}
    </div>
  );
}

/**
 * A centred single column, for the study flow.
 *
 * The split collapses here on purpose: stage work needs no chrome competing with it,
 * and 720px keeps the translation near a 62ch measure.
 */
export function FocusCanvas({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-5 py-8 md:px-8 md:py-12">{children}</div>
  );
}

/** Everything else — lists, charts, attribution. */
export function WideCanvas({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-5 py-8 md:px-10 md:py-10">{children}</div>
  );
}

/**
 * Section header. The `⋯` affordance from the reference appears only where `action` is
 * given — it is a control, not a decoration.
 */
export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4">
      <h2 className="display text-[22px] leading-tight">{title}</h2>
      {action}
    </div>
  );
}
