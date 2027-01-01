import { App as Phone } from "@capacitor/app";
import { useCallback, useEffect, useRef, useState } from "react";
import { canUpdate, findUpdate, installUpdate, mayInstall } from "../lib/update.ts";

const AGAIN_AFTER = 12 * 60 * 60 * 1000;

export type UpdateStep = "idle" | "checking" | "newest" | "offline" | "permission" | "loading" | "failed";
/** Null in a browser and in the Google Play edition: both are updated for the player. */
export type UpdateControls = {
  /** The newer version, once found. */
  version: string | null;
  step: UpdateStep;
  percent: number;
  check: () => void;
  install: () => void;
} | null;

export function useUpdate(): UpdateControls {
  const [version, setVersion] = useState<string | null>(null);
  const [step, setStep] = useState<UpdateStep>("idle");
  const [percent, setPercent] = useState(0);
  const checkedAt = useRef(0);
  const busy = useRef(false);

  const look = useCallback(async (asked: boolean) => {
    if (busy.current) return;
    busy.current = true;
    if (asked) setStep("checking");
    try {
      const found = await findUpdate();
      checkedAt.current = Date.now();
      setVersion(found);
      if (asked) setStep(found ? "idle" : "newest");
    } catch {
      // Unasked, this stays quiet: the game works without it.
      if (asked) setStep("offline");
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!canUpdate()) return;
    void look(false);
    const handle = Phone.addListener("appStateChange", ({ isActive }) => {
      if (isActive && Date.now() - checkedAt.current > AGAIN_AFTER) void look(false);
    });
    return () => void handle.then((h) => h.remove());
  }, [look]);

  if (!canUpdate()) return null;
  return {
    version,
    step,
    percent,
    check: () => void look(true),
    install: async () => {
      if (!version || busy.current) return;
      busy.current = true;
      try {
        if (!(await mayInstall())) return setStep("permission");
        setPercent(0);
        setStep("loading");
        await installUpdate(version, setPercent);
        setStep("idle");
      } catch {
        setStep("failed");
      } finally {
        busy.current = false;
      }
    },
  };
}
