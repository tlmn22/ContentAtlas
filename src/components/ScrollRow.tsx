"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

/**
 * Horizontal row with snap scrolling, edge fades and ‹ › buttons (pointer
 * devices only; touch users swipe). Buttons and fades appear only on the
 * side that has more to scroll to.
 */
export default function ScrollRow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [update]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const fade = (on: boolean) => (on ? "opacity-100" : "pointer-events-none opacity-0");

  return (
    <div className="group/row relative">
      <div
        ref={ref}
        className="scroll-row -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:gap-4"
      >
        {children}
      </div>

      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 -left-4 w-12 bg-gradient-to-r from-background to-transparent transition-opacity duration-300 ${fade(canLeft)}`}
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 -right-4 w-12 bg-gradient-to-l from-background to-transparent transition-opacity duration-300 ${fade(canRight)}`}
      />

      <button
        type="button"
        aria-label="Өмнөх"
        onClick={() => scrollBy(-1)}
        className={`absolute -left-3 top-[38%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/95 text-foreground shadow-lg ring-1 ring-white/10 backdrop-blur transition hover:bg-accent hover:text-black pointer-fine:flex md:opacity-0 md:group-hover/row:opacity-100 ${canLeft ? "" : "!hidden"}`}
      >
        <Chevron dir="left" />
      </button>
      <button
        type="button"
        aria-label="Дараах"
        onClick={() => scrollBy(1)}
        className={`absolute -right-3 top-[38%] hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/95 text-foreground shadow-lg ring-1 ring-white/10 backdrop-blur transition hover:bg-accent hover:text-black pointer-fine:flex md:opacity-0 md:group-hover/row:opacity-100 ${canRight ? "" : "!hidden"}`}
      >
        <Chevron dir="right" />
      </button>
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
