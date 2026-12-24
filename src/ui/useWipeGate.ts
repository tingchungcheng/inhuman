import { useEffect, useState } from "react";
import { wipeTo } from "./wipe";

/**
 * For full-screen views that the game opens by itself (story scenes, results):
 * true once the wipe has covered the screen, so the view appears behind it.
 * `key` names the view that should be open, null for none.
 */
export function useWipeGate(key: string | null, delayMs = 0): boolean {
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) {
      setShown(null);
      return;
    }
    let live = true;
    const t = window.setTimeout(() => wipeTo(() => live && setShown(key)), delayMs);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [key, delayMs]);
  return key !== null && shown === key;
}
