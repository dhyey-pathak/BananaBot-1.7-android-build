import { useEffect, useState } from "react";

/**
 * Keeps a modal/overlay mounted briefly while its CSS exit animation plays.
 * Immediately unmounts when prefers-reduced-motion or data-motion="off|reduced" is active.
 */
export function useAnimatedPresence(open: boolean, exitMs = 140): {
  shouldRender: boolean;
  exiting: boolean;
} {
  const [rendered, setRendered] = useState(open);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setExiting(false);
      return;
    }

    const motionAttr = document.documentElement.dataset.motion;
    const reducedOs =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (motionAttr === "off" || motionAttr === "reduced" || reducedOs) {
      setRendered(false);
      setExiting(false);
      return;
    }

    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setExiting(false);
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);

  return { shouldRender: rendered, exiting };
}
