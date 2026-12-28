/**
 * The shape of the first screen while the app itself is still loading. Rendered into the page
 * ahead of time, so a slow connection shows this and not an empty screen. The page says which
 * shape fits: someone new gets the first question, everyone else gets Main.
 */
export function Skeleton({ late = false }: { late?: boolean }) {
  return (
    <div className="skeleton" data-late={late} role="status">
      <span className="sr-only">Sebentar…</span>
      <div className="screen with-tabs for-player" aria-hidden="true">
        <div className="row between">
          <Bone w="5rem" h="1.25rem" />
          <Bone w="6rem" h="1.25rem" />
        </div>
        <Bone w="88px" h="128px" r="28px" />
        <Bone w="11rem" h="1.75rem" />
        <Bone w="100%" h="72px" r="18px" />
        <Bone w="100%" h="76px" r="26px" />
        <Bone w="100%" h="80px" r="24px" />
      </div>
      <div className="tabs for-player" aria-hidden="true">
        <div className="tabs-clip" />
      </div>
      <div className="screen for-new" aria-hidden="true">
        <Bone w="7rem" h="1.25rem" />
        <Bone w="100%" h="104px" r="18px" />
        <Bone w="70%" h="3.5rem" />
        <Bone w="100%" h="60px" r="18px" />
        <Bone w="100%" h="52px" r="16px" />
      </div>
    </div>
  );
}
export const Bone = ({ w, h, r = "999px" }: { w: string; h: string; r?: string }) => (
  <span className="bone" style={{ width: w, height: h, borderRadius: r }} />
);
