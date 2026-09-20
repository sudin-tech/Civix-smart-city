import { useEffect, useRef, useState } from "react";

export function useCountUp(target: number, duration = 550) {
  const [display, setDisplay] = useState(0);
  const lastTarget = useRef<number | null>(null);

  useEffect(() => {
    if (typeof target !== "number" || Number.isNaN(target)) {
      lastTarget.current = target;
      return;
    }
    if (lastTarget.current === target) return;
    lastTarget.current = target;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(target);
      return;
    }

    let raf: number | undefined;
    const start = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const step = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      setDisplay(Math.round(easeOutCubic(p) * target));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [target, duration]);

  return display;
}