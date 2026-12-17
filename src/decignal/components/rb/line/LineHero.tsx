"use client";

import { useEffect, useRef } from "react";

/** The home hero as a living ink drawing (11-23). The SVG is built on the client and runs only while the hero is on
 *  screen; reduced motion shows one still frame (the library's run() handles that). */
export function LineHero() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let stop: (() => void) | null = null;
    let alive = true;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stop) {
        import("./estate").then(({ mountEstate }) => {
          if (alive && !stop) stop = mountEstate(host);
        });
      } else if (!e.isIntersecting && stop) {
        stop();
        stop = null;
      }
    });
    io.observe(host);
    return () => {
      alive = false;
      io.disconnect();
      stop?.();
    };
  }, []);

  return <div ref={ref} className="ln-live" />;
}
