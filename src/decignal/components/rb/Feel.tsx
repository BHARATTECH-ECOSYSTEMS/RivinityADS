"use client";

import { useEffect } from "react";

/**
 * Two cursor behaviours, wired once for the whole site (mounted in the v3 layout).
 *
 * 1. The fallback button (an `.rb-btn` Cloth.tsx could not draw, no WebGL), after the Lume recording (FINISH-PLAN 2.1): where the pointer sits the
 *    pill dents, and the whole body drags and skews toward the pointer, pinched and soft (~200 ms in). The label
 *    moves with it. On leave it settles flat over ~0.5 s with a slight overshoot. Our look: the stitched seam,
 *    no knitted texture. A spring per button drives `transform` and two custom properties for the dent.
 *
 * 2. The pressing headline (`[data-press]`, letters split as `.rb-ch`), matched to Lume's "Meet your
 *    multiplier" (walkthrough 11-23 F2): letters near the pointer ease lighter, weight only, with a smoothstep
 *    falloff over 400 px on the line under the pointer, a 0.158 s time constant in and out. No colour change.
 *    On touch screens one wave runs across each line once.
 *
 * 3. The felt cast (every `.rb-felt` composition and each `.rb-char` of the beam): a composition breathes and blinks only while it is on screen (`data-live`,
 *    so pages full of felt cost nothing off screen). With a mouse, the pieces lean toward the pointer, stronger
 *    the nearer it is, and blink once at it when it arrives over them (`data-wink`).
 *
 * All stop their frame loop when settled; nothing runs with reduced motion.
 */

type Spring = { x: number; v: number };
const spring = (s: Spring, to: number, k: number, d: number) => {
  s.v = (s.v + (to - s.x) * k) * d;
  s.x += s.v;
  return Math.abs(s.v) > 0.0004 || Math.abs(to - s.x) > 0.0004;
};

type Btn = { el: HTMLElement; cx: number; cy: number; w: number; h: number; ox: Spring; oy: Spring; dent: Spring; press: Spring; tx: number; ty: number; on: boolean; down: boolean };

type Ch = { el: HTMLElement; cx: number; cy: number; lh: number; p: number; to: number; w0: number };
type Head = { el: HTMLElement; chs: Ch[]; on: boolean; px: number; py: number; seen: boolean };

/** The weight a letter eases to right under the pointer (rest is the heading's own 800). */
const LIGHT = 480;

export function Feel() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const btns = new Map<HTMLElement, Btn>();
    const heads = new Map<HTMLElement, Head>();
    let raf = 0;

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    // ---------- buttons ----------
    const btnOf = (el: HTMLElement) => {
      let b = btns.get(el);
      if (!b) {
        // the resting box in page coordinates, taken before any transform of ours is applied
        const r = el.getBoundingClientRect();
        b = { el, cx: r.left + r.width / 2 + scrollX, cy: r.top + r.height / 2 + scrollY, w: r.width, h: r.height, ox: { x: 0, v: 0 }, oy: { x: 0, v: 0 }, dent: { x: 0, v: 0 }, press: { x: 0, v: 0 }, tx: 0, ty: 0, on: false, down: false };
        btns.set(el, b);
      }
      return b;
    };
    const stepBtn = (b: Btn) => {
      // in: stiffer and well damped (~200 ms); out: softer with a slight overshoot (~0.5 s)
      const k = b.on ? 0.2 : 0.12;
      const d = b.on ? 0.68 : 0.76;
      let live = spring(b.ox, b.on ? b.tx : 0, k, d);
      live = spring(b.oy, b.on ? b.ty : 0, k, d) || live;
      live = spring(b.dent, b.on ? 1 : 0, 0.22, 0.66) || live;
      live = spring(b.press, b.down ? 1 : 0, 0.35, 0.6) || live;
      const { el } = b;
      const ox = b.ox.x;
      const oy = b.oy.x;
      // drag toward the pointer, tip the near end toward it, pinch along the pull
      const s = 1 - b.press.x * 0.04;
      el.style.transform = `translate(${(ox * 9).toFixed(2)}px, ${(oy * 6).toFixed(2)}px) rotate(${(ox * oy * 12).toFixed(2)}deg) skewX(${(-ox * oy * 5).toFixed(2)}deg) scale(${(s * (1 + Math.abs(ox) * 0.035)).toFixed(4)}, ${(s * (1 - Math.abs(ox) * 0.03 + Math.abs(oy) * 0.04)).toFixed(4)})`;
      el.style.setProperty("--dx", `${(50 + Math.max(-0.42, Math.min(0.42, ox)) * 100).toFixed(1)}%`);
      el.style.setProperty("--dy", `${(50 + Math.max(-0.22, Math.min(0.22, oy)) * 100).toFixed(1)}%`);
      el.style.setProperty("--dent", b.dent.x.toFixed(3));
      if (!live && !b.on) {
        el.style.transform = "";
        el.style.removeProperty("--dent");
        btns.delete(el);
        return false;
      }
      return live;
    };

    // ---------- headlines ----------
    const measure = (h: Head) => {
      h.chs = [...h.el.querySelectorAll<HTMLElement>(".rb-ch")].map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const old = h.chs.find((c) => c.el === el);
        return {
          el,
          cx: r.left + r.width / 2 + scrollX,
          cy: r.top + r.height / 2 + scrollY,
          lh: r.height,
          p: old?.p ?? 0,
          to: 0,
          w0: parseFloat(cs.fontWeight) || 800,
        };
      });
    };
    const headOf = (el: HTMLElement) => {
      let h = heads.get(el);
      if (!h) {
        h = { el, chs: [], on: false, px: 0, py: 0, seen: false };
        heads.set(el, h);
        measure(h);
      }
      return h;
    };
    const stepHead = (h: Head, dt: number) => {
      // Lume's "Meet your multiplier", measured: letters near the pointer get lighter (weight only: no colour, no
      // transform), a smoothstep falloff over ~400 px on the line under the pointer, easing with a 0.158 s time
      // constant toward the target and back on leave
      const R = 400;
      const k = 1 - Math.exp(-dt / 0.158);
      let live = false;
      for (const c of h.chs) {
        let to = 0;
        if (h.on) {
          const dx = Math.abs(h.px - c.cx);
          const dy = Math.abs(h.py - c.cy);
          const t = dy < c.lh * 0.6 ? Math.max(0, Math.min(1, 1 - dx / R)) : 0;
          to = t * t * (3 - 2 * t);
        }
        c.to = to;
        c.p += (c.to - c.p) * k;
        if (Math.abs(c.to - c.p) < 0.002) c.p = c.to;
        else live = true;
        if (c.p < 0.002) c.el.style.removeProperty("font-variation-settings");
        else c.el.style.fontVariationSettings = `"wght" ${(c.w0 + (LIGHT - c.w0) * c.p).toFixed(1)}`;
      }
      return live || h.on;
    };

    let lastT = 0;
    function frame(now: number) {
      raf = 0;
      const dt = Math.min((now - (lastT || now - 16)) / 1000, 0.064);
      lastT = now;
      let live = false;
      for (const b of [...btns.values()]) live = stepBtn(b) || live;
      for (const h of heads.values()) live = stepHead(h, dt) || live;
      if (!live) lastT = 0;
      if (live) kick();
    }

    // ---------- pointer wiring ----------
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const t = e.target as Element | null;
      const el = t?.closest?.<HTMLElement>(".rb-btn:not([data-cloth])") ?? null;
      for (const b of btns.values()) if (b.el !== el) b.on = false;
      if (el) {
        const b = btnOf(el);
        b.on = true;
        b.tx = Math.max(-0.5, Math.min(0.5, (e.clientX + scrollX - b.cx) / b.w));
        b.ty = Math.max(-0.5, Math.min(0.5, (e.clientY + scrollY - b.cy) / b.h));
      }
      const hEl = t?.closest?.<HTMLElement>("[data-press]") ?? null;
      for (const h of heads.values()) if (h.el !== hEl) h.on = false;
      if (hEl) {
        const h = headOf(hEl);
        if (!h.on) measure(h);
        h.on = true;
        h.px = e.clientX + scrollX;
        h.py = e.clientY + scrollY;
      }
      if (el || hEl || btns.size || heads.size) kick();
    };
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(".rb-btn:not([data-cloth])");
      if (!el || e.pointerType !== "mouse") return;
      btnOf(el).down = true;
      kick();
    };
    const onUp = () => {
      for (const b of btns.values()) b.down = false;
      kick();
    };
    const onLeaveDoc = () => {
      for (const b of btns.values()) b.on = false;
      for (const h of heads.values()) h.on = false;
      kick();
    };
    const remeasure = () => {
      for (const h of heads.values()) measure(h);
    };

    // ---------- the felt cast ----------
    const live = new Set<HTMLElement>();
    const lean = new Map<HTMLElement, number>();
    const winked = new WeakMap<HTMLElement, number>();
    let px = -1e4;
    let py = -1e4;
    let leanRaf = 0;
    const seen = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) {
            el.dataset.live = "";
            live.add(el);
          } else {
            delete el.dataset.live;
            live.delete(el);
          }
        }
      },
      { rootMargin: "80px 0px" },
    );
    // a set held by this effect, not a mark on the element: a remount (strict mode, fast refresh) must watch again
    const watched = new WeakSet<HTMLElement>();
    const watchFelts = () =>
      document.querySelectorAll<HTMLElement>(".rb-felt, .rb-char, .rb-mini").forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        seen.observe(el);
      });
    watchFelts();
    // client navigations bring new pages of felt
    let mutT = 0;
    const mo = new MutationObserver(() => {
      clearTimeout(mutT);
      mutT = window.setTimeout(watchFelts, 120);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const leanFrame = () => {
      leanRaf = 0;
      for (const el of live) {
        if (!el.isConnected) {
          live.delete(el);
          seen.unobserve(el);
          continue;
        }
        const r = el.getBoundingClientRect();
        const dx = px - (r.left + r.width / 2);
        const dy = py - (r.top + r.height / 2);
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 900);
        const lx = Math.round(Math.max(-1, Math.min(1, dx / (r.width * 1.1))) * near * 100) / 100;
        if (lean.get(el) !== lx) {
          lean.set(el, lx);
          el.style.setProperty("--lx", String(lx));
        }
        const inside = px > r.left && px < r.right && py > r.top && py < r.bottom;
        const t = performance.now();
        if (inside && t - (winked.get(el) ?? 0) > 2600) {
          winked.set(el, t);
          el.dataset.wink = "";
          window.setTimeout(() => delete el.dataset.wink, 520);
        }
      }
    };
    const onFeltMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX;
      py = e.clientY;
      if (!leanRaf && live.size) leanRaf = requestAnimationFrame(leanFrame);
    };

    let ro: ResizeObserver | null = null;
    let io: IntersectionObserver | null = null;
    if (fine) {
      addEventListener("pointermove", onMove, { passive: true });
      addEventListener("pointermove", onFeltMove, { passive: true });
      addEventListener("pointerdown", onDown, { passive: true });
      addEventListener("pointerup", onUp, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeaveDoc);
      addEventListener("resize", remeasure, { passive: true });
      // fonts and the rise entrance move letters: measure again once things settle
      ro = new ResizeObserver(remeasure);
      ro.observe(document.body);
    } else {
      // touch: one pressing wave across each headline line when it first shows
      io = new IntersectionObserver(
        (es) => {
          for (const e of es) {
            if (!e.isIntersecting) continue;
            const el = e.target as HTMLElement;
            io?.unobserve(el);
            window.setTimeout(() => wave(el), 900);
          }
        },
        { threshold: 0.6 },
      );
      document.querySelectorAll<HTMLElement>("[data-press]").forEach((el) => io?.observe(el));
    }
    function wave(el: HTMLElement) {
      const h = headOf(el);
      measure(h);
      if (!h.chs.length) return;
      const xs = h.chs.map((c) => c.cx);
      const x0 = Math.min(...xs) - 60;
      const x1 = Math.max(...xs) + 60;
      const ys = [...new Set(h.chs.map((c) => Math.round(c.cy)))];
      const t0 = performance.now();
      const T = 650;
      const go = (t: number) => {
        const k = (t - t0) / T;
        const line = Math.floor(k);
        if (line >= ys.length) {
          h.on = false;
          kick();
          return;
        }
        h.on = true;
        h.py = ys[line];
        h.px = x0 + (x1 - x0) * (k - line);
        kick();
        requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    }

    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointermove", onFeltMove);
      seen.disconnect();
      mo.disconnect();
      clearTimeout(mutT);
      cancelAnimationFrame(leanRaf);
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("pointerleave", onLeaveDoc);
      removeEventListener("resize", remeasure);
      ro?.disconnect();
      io?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
