// Frame sequences on a canvas (the yard, the haul, the phone hero's line): Blender renders played by scroll. The
// ends and every eighth frame load first, so any scroll position has a near frame at once. Drawing takes the nearest
// decoded frame and blends the next one in only round the midpoint: a long cross-fade between two poses reads as
// a ghost.

import { bank, type Pic } from "./ind/bank";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---------- the page's one clock (B2, 11-18) ----------
// One requestAnimationFrame for the whole page. Each frame, in this order: Lenis moves the scroll (desktop wheel), the
// scroll position and the screen's size are read once, then every job runs in its order (the hero, the sections'
// DOM, the 3D stages last). A job reads the cached geometry here (rect(), never getBoundingClientRect on a tracked
// element) and then writes; so no job reads layout after another one wrote it. Section boxes are measured on resize
// and whenever the page's height changes (ResizeObserver), never per frame. The clock runs while the page scrolls,
// while any job asks for another frame (returns true), and after wake().
//
// For section transitions (another builder): `clock.y`, `clock.vh` and `progress(el)` are the shared timeline, read
// at the same moment by everything that draws in that frame.

export type Clock = {
  /** this frame's time (ms, the rAF stamp) */
  t: number;
  /** the scroll position, read once at the frame's start (after Lenis moved it) */
  y: number;
  /** the screen's height now (changes with Android's address bar) and its small, stable height (100svh in px) */
  vh: number;
  svh: number;
  vw: number;
  /** true while the page has scrolled within the last 200 ms */
  scrolling: boolean;
  /** the time since the previous frame when the clock ran without a pause (0 after a pause): the real frame time */
  dt: number;
};
export const clock: Clock = { t: 0, y: 0, vh: 800, svh: 800, vw: 1200, scrolling: false, dt: 0 };
let chained = false;
type Job = { fn: (c: Clock) => boolean | void; order: number };
const jobs: Job[] = [];
let raf = 0;
let lastScroll = -1e9;
let pre: ((t: number) => boolean | void) | null = null;
const tracked = new Map<Element, { top: number; h: number }>();
let probe: HTMLElement | null = null;
let ro: ResizeObserver | null = null;
let started = false;

function measureAll() {
  if (typeof window === "undefined") return;
  const y = window.scrollY;
  for (const [el, g] of tracked) {
    const r = el.getBoundingClientRect();
    g.top = r.top + y;
    g.h = r.height;
  }
  clock.vw = innerWidth;
  clock.vh = innerHeight;
  clock.svh = probe ? probe.offsetHeight || innerHeight : innerHeight;
  wake();
}
let remeasure = 0;
function soon() {
  if (!remeasure) remeasure = requestAnimationFrame(() => ((remeasure = 0), measureAll()));
}
function boot() {
  if (started || typeof window === "undefined") return;
  started = true;
  probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  addEventListener(
    "scroll",
    () => {
      lastScroll = performance.now();
      wake();
    },
    { passive: true },
  );
  // a resize that only changes the height (Android's address bar showing or hiding) keeps the layout's svh: the
  // geometry is re-read but nothing that depends on svh moves
  addEventListener("wheel", wake, { passive: true });
  addEventListener("resize", soon);
  ro = new ResizeObserver(soon);
  ro.observe(document.body);
  document.fonts?.ready.then(soon);
  measureAll();
}
function tick(t: number) {
  raf = 0;
  const busy = pre?.(t) === true;
  clock.dt = chained ? t - clock.t : 0;
  clock.t = t;
  clock.y = window.scrollY;
  clock.vh = innerHeight;
  clock.scrolling = performance.now() - lastScroll < 200;
  let more = clock.scrolling || busy;
  for (const j of jobs) {
    try {
      if (j.fn(clock) === true) more = true;
    } catch (e) {
      console.error(e);
    }
  }
  chained = more;
  if (more) wake();
}
/** ask for a frame */
export function wake() {
  if (!raf && typeof window !== "undefined") raf = requestAnimationFrame(tick);
}
/** run fn every frame the clock runs (order: lower first; the hero 0, sections 10, stages 100); return true from it
 *  to ask for the next frame. Returns the unsubscribe. */
export function onFrame(fn: (c: Clock) => boolean | void, order = 10) {
  boot();
  const j = { fn, order };
  jobs.push(j);
  jobs.sort((a, b) => a.order - b.order);
  wake();
  return () => {
    const i = jobs.indexOf(j);
    if (i >= 0) jobs.splice(i, 1);
  };
}
/** Lenis (or anything that moves the scroll) runs first in every frame; it returns true while it is still moving */
export function beforeFrame(fn: ((t: number) => boolean | void) | null) {
  boot();
  pre = fn;
  if (fn) wake();
}
/** cache an element's place on the page (not sticky or transformed ones: their box moves with the scroll) */
export function track(el: Element) {
  boot();
  if (!tracked.has(el)) {
    const r = el.getBoundingClientRect();
    tracked.set(el, { top: r.top + window.scrollY, h: r.height });
    ro?.observe(el);
  }
  return () => {
    tracked.delete(el);
    ro?.unobserve(el);
  };
}
/** a tracked element's box on the screen this frame, from the cache (no layout read) */
export function rect(el: Element) {
  const g = tracked.get(el);
  if (!g) {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, height: r.height };
  }
  const top = g.top - clock.y;
  return { top, bottom: top + g.h, height: g.h };
}
/** re-measure every tracked box (call after a layout change that does not resize the page) */
export const remeasureAll = soon;
/** a resize that matters to a layout in svh: on touch screens a change of height alone is the address bar showing or
 *  hiding, which moves nothing laid out in svh (and re-laying out mid-scroll is what made the pinned sections jump) */
export function onResize(fn: () => void) {
  let w = typeof window === "undefined" ? 0 : innerWidth;
  let h = typeof window === "undefined" ? 0 : innerHeight;
  const coarse = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const on = () => {
    const bar = coarse && innerWidth === w && Math.abs(innerHeight - h) < 160;
    w = innerWidth;
    h = innerHeight;
    if (!bar) fn();
  };
  addEventListener("resize", on);
  return () => removeEventListener("resize", on);
}
/** write an attribute only when it changes (an unchanged write on <html> can restyle the whole page) */
export function attr(el: Element, name: string, value: string | null) {
  if (el.getAttribute(name) === value) return;
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

export type Frames = {
  /** Fills the canvas with fractional frame f, from the part `crop` of each frame (fractions x, y, w, h; the
   *  whole frame when left out); false while no frame near it has loaded. */
  draw: (
    ctx: CanvasRenderingContext2D,
    f: number,
    crop?: [number, number, number, number],
  ) => boolean;
  has: (i: number) => boolean;
  cancel: () => void;
};

/** blend: the part of the way between two frames over which the next one fades in (a narrow window for
 *  fast-moving sequences, where any cross-fade would show the moving thing twice).
 *  The files come through the engine's frame bank (ind/bank.ts, site-wide pass 11-12): fetched six at a time
 *  across every sequence on the page (before the first scroll only each sequence's two ends), decoded off the
 *  main thread into a small window round the frame on screen, ahead in the direction of travel. An <img> per
 *  frame decoded on the main thread at its first draw, and held every frame it had seen. */
export function frames(
  src: (i: number) => string,
  n: number,
  onLoad: () => void,
  blend: [number, number] = [0.3, 0.7],
): Frames {
  const b = bank(src, Array.from({ length: n }, (_, i) => i), onLoad);
  const size = (im: Pic) => ("naturalWidth" in im ? [im.naturalWidth, im.naturalHeight] : [im.width, im.height]);
  return {
    draw(ctx, f, crop) {
      b.focus(f);
      const i = Math.floor(f);
      let ai = b.near(i, -1);
      if (ai < 0) ai = b.near(i, 1);
      if (ai < 0) return false;
      const a = b.pic(ai)!;
      const { width, height } = ctx.canvas;
      const put = (im: Pic) => {
        if (!crop) return ctx.drawImage(im, 0, 0, width, height);
        const [x, y, w, h] = crop;
        const [iw, ih] = size(im);
        ctx.drawImage(im, x * iw, y * ih, w * iw, h * ih, 0, 0, width, height);
      };
      ctx.globalAlpha = 1;
      put(a);
      const nb = ai === i ? b.pic(i + 1) : undefined;
      const k = smooth(blend[0], blend[1], f - i);
      if (nb && k > 0.01) {
        ctx.globalAlpha = k;
        put(nb);
        ctx.globalAlpha = 1;
      }
      return true;
    },
    has: (i) => b.has(i),
    cancel: () => b.dispose(),
  };
}
