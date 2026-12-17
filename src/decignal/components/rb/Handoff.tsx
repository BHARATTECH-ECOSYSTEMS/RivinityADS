"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Drives every Scene on the page (components/rb/Scene.tsx). One handover between sections everywhere: frames follow
 * each other without overlapping; the arriving one opens from an inset card to the full window (rb-frame.css).
 *
 * Per section it writes, only when they change:
 *  --e  arrival, 0 while its top is a window below, 1 when the frame lands (the section's own unfolding reads this)
 *  --p  progress through its held steps, 0 to 1
 *  --x  leaving: scrolling away after its hold, 0 to 1
 *  data-step  the step in hand; data-in  set once the frame is half in (one-shot entrances)
 * and `data-over` when a frame's content is taller than the window (an audit flag; content is never scaled). Step rails (`[data-go]`) move the page to their step.
 * Reduced motion: every frame settled at its last state, no cover.
 */
export function Handoff() {
  const path = usePathname();
  useEffect(() => {
    const main = document.querySelector<HTMLElement>(".rb-main");
    if (!main) return;
    const layered = !!main.closest(".v3-home");
    const secs = [...main.querySelectorAll<HTMLElement>(":scope > section.fx")];
    if (!secs.length) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phoneQ = matchMedia("(max-width: 899.98px)");
    type S = { el: HTMLElement; pin: HTMLElement; body: HTMLElement; top: number; h: number; n: number; last: boolean; v: Record<string, string> };
    const S: S[] = secs.map((el, i) => ({
      el,
      pin: el.querySelector<HTMLElement>(":scope > .fx-pin")!,
      body: el.querySelector<HTMLElement>(":scope > .fx-pin > .fx-body")!,
      top: 0,
      h: 0,
      n: 1,
      last: i === secs.length - 1,
      v: {},
    }));
    let vh = innerHeight;

    // Never scale content to fit (Aarav 11-23: "fit" means fill the screen at a readable size). Overflow is only
    // flagged (data-over) so the audits can find a frame whose layout needs rebalancing.
    const fit = (s: S) => {
      s.el.toggleAttribute("data-over", s.body.scrollHeight > s.pin.clientHeight + 1);
    };
    const measure = () => {
      vh = innerHeight;
      const phone = phoneQ.matches;
      for (const s of S) {
        const st = s.el.style;
        s.n = Math.max(1, parseInt(phone ? st.getPropertyValue("--np") : st.getPropertyValue("--n"), 10) || 1);
        s.el.style.setProperty("--steps", String(s.n));
      }
      for (const s of S) {
        const r = s.el.getBoundingClientRect();
        s.top = r.top + scrollY;
        s.h = r.height - (layered && !s.last ? s.pin.offsetHeight : 0);
        fit(s);
      }
    };

    const set = (s: S, k: string, val: string) => {
      if (s.v[k] === val) return;
      s.v[k] = val;
      if (k === "step") s.el.dataset.step = val;
      else s.el.style.setProperty(k, val);
    };
    const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
    let raf = 0;
    const frame = () => {
      raf = 0;
      const y = scrollY;
      S.forEach((s, i) => {
        const local = y - s.top;
        const hold = s.h - vh;
        const e = i === 0 ? 1 : still ? 1 : clamp((local + vh) / vh);
        const p = still ? 1 : hold > 1 ? clamp(local / hold) : local >= 0 ? 1 : 0;
        const x = s.last || still ? 0 : clamp((local - hold) / vh);
        set(s, "--e", e.toFixed(3));
        set(s, "--p", p.toFixed(3));
        set(s, "--x", x.toFixed(3));
        const step = String(Math.min(s.n - 1, Math.floor((still && layered && hold > 1 ? clamp(local / hold) : p) * s.n)));
        set(s, "step", step);
        set(s, "--s", step);
        if (e > 0.5 && !s.el.hasAttribute("data-in")) s.el.setAttribute("data-in", "");
      });
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onResize = () => {
      measure();
      kick();
    };
    const onClick = (ev: MouseEvent) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-go]");
      if (!b) return;
      const s = S.find((t) => t.el.contains(b));
      if (!s) return;
      const k = Number(b.dataset.go);
      if (!Number.isInteger(k) || k < 0 || k >= s.n) return;
      const hold = s.h - vh;
      scrollTo({ top: s.top + (hold * (k + 0.5)) / s.n, behavior: still ? "auto" : "smooth" });
    };

    document.documentElement.dataset.fx = "";
    measure();
    frame();
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", onResize, { passive: true });
    phoneQ.addEventListener("change", onResize);
    main.addEventListener("click", onClick);
    const ro = new ResizeObserver(onResize);
    ro.observe(main);
    document.fonts?.ready.then(onResize);
    return () => {
      removeEventListener("scroll", kick);
      removeEventListener("resize", onResize);
      phoneQ.removeEventListener("change", onResize);
      main.removeEventListener("click", onClick);
      ro.disconnect();
      cancelAnimationFrame(raf);
      delete document.documentElement.dataset.fx;
    };
  }, [path]);
  return null;
}
