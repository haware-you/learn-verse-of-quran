/**
 * The character who guides the player. It talks about the game only: it never stands on the
 * Qur'an card, never quotes or explains a verse, and never looks stern after a miss.
 * "focus" is the stern one, so it is kept for the most ambitious goal.
 */
export type Pose = "think" | "explain" | "calm" | "surprised" | "happy" | "focus";

export function Guide({ pose, size = 72 }: { pose: Pose; size?: number }) {
  // Always beside text that says the same thing, so it is decoration to a screen reader.
  return <img key={pose} className="guide" data-pose={pose} src={`/guide/${pose}.webp`} alt="" width={size} height={size} />;
}

/** The guide with something to say. */
export function GuideSays({ pose, size = 84, children }: { pose: Pose; size?: number; children: React.ReactNode }) {
  return (
    <div className="row" style={{ gap: "1rem" }}>
      <Guide pose={pose} size={size} />
      <p className="bubble grow">{children}</p>
    </div>
  );
}
