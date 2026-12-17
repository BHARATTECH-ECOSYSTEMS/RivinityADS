"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { beforeFrame, wake } from "./frames";

/** the one Lenis, while it runs (desktop wheel and trackpad); null on touch, under reduced motion and with ?smooth=off */
let lenis: Lenis | null = null;
/** the path back/forward went to, so the route change that follows keeps the position the browser restores. A
 *  same-page #anchor (the skip link's #main) fires popstate too but no route change: its path is not the next one's */
let popped: string | null = null;

const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/** Back to the very top of this page: a glide through Lenis where it runs, the browser's own glide elsewhere, a cut
 *  under reduced motion. The nav hears "v3:top" and closes its menu. */
export function toTop() {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (lenis) {
    lenis.scrollTo(0, { immediate: still, force: true });
    wake();
  } else window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
  window.dispatchEvent(new Event("v3:top"));
}

/** Wheel and trackpad smoothing on desktop only (off with ?smooth=off, for comparing the two). Touch keeps the phone's own scroll (Krupal: phones must
 *  scroll smoothly), and reduced motion keeps the browser's. It also owns the page's way back to the top: a nav or
 *  footer link to the page you are on (Next's Link does nothing there) glides to the hero, and a new page always
 *  opens at its top while back and forward keep the position they return to. */
export function SmoothScroll() {
  const path = usePathname();

  useEffect(() => {
    if (matchMedia("(pointer: coarse), (prefers-reduced-motion: reduce)").matches) return;
    // the A/B switch: ?smooth=off keeps the browser's own scroll from then on, ?smooth=on brings the smoothing back
    const ask = new URLSearchParams(location.search).get("smooth");
    try {
      if (ask === "off") localStorage.setItem("v3-smooth", "off");
      if (ask === "on") localStorage.removeItem("v3-smooth");
      if (localStorage.getItem("v3-smooth") === "off") return;
    } catch {
      if (ask === "off") return;
    }
    // Lenis runs first in the page's one frame (frames.ts clock), so the hero, the sections and the 3D stages all
    // read the position it has just set: no element or canvas trails the scroll by a frame (B2, 11-18)
    const l = new Lenis({ autoRaf: false, lerp: 0.1 });
    lenis = l;
    beforeFrame((t) => {
      l.raf(t);
      return !!l.isScrolling;
    });
    return () => {
      beforeFrame(null);
      lenis = null;
      l.destroy();
    };
  }, []);

  // a link in the nav or the footer to this same page (trailing slash and hash aside): no navigation, back to the top.
  // Captured on the document, ahead of React, so Next's Link sees defaultPrevented and stays put.
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || !a.closest(".v3-nav, footer")) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || norm(to.pathname) !== norm(location.pathname)) return;
      e.preventDefault();
      toTop();
    };
    const pop = () => {
      popped = norm(location.pathname);
    };
    document.addEventListener("click", click, true);
    addEventListener("popstate", pop);
    return () => {
      document.removeEventListener("click", click, true);
      removeEventListener("popstate", pop);
    };
  }, []);

  // keyboard focus in a held (sticky) stage that the next section has already risen over (Shift+Tab back into it):
  // the browser counts the element as on screen and leaves it under the cover, so the page jumps back to the last
  // place the stage is whole, where the covering section's top meets the screen's foot. At once, in the focus event:
  // a frame later the page may already have hidden the covered stage (IndNav's data-covered) and dropped the focus
  useEffect(() => {
    const focus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches?.(":focus-visible")) return;
      let held = el.parentElement;
      while (held && getComputedStyle(held).position !== "sticky") held = held.parentElement;
      if (!held) return;
      const r = el.getBoundingClientRect();
      const on = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 12))));
      if (!on || held.contains(on) || on.contains(el)) return;
      // the section on top: a later child of <main> (the nav, the cookie bar and the footer are not, and stay put)
      const main = el.closest("main");
      let cover: Element | null = on;
      while (cover && cover.parentElement !== main) cover = cover.parentElement;
      if (!main || !cover || cover.contains(el)) return;
      const to = Math.max(0, cover.getBoundingClientRect().top + scrollY - innerHeight - 1);
      if (to >= scrollY) return;
      if (lenis) lenis.scrollTo(to, { immediate: true, force: true });
      else window.scrollTo({ top: to, behavior: "instant" });
    };
    document.addEventListener("focusin", focus);
    return () => document.removeEventListener("focusin", focus);
  }, []);

  // a new page opens at its top: Lenis measures the new page and drops the old one's place (Next has already set the
  // window to 0, but Lenis would otherwise glide back to where it was). Back and forward, #anchors and the first load
  // (a reload keeps its place) are left alone.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const back = popped === norm(path);
    popped = null;
    if (back) {
      lenis?.resize();
      return;
    }
    if (!lenis || location.hash) return;
    lenis.resize();
    lenis.scrollTo(0, { immediate: true, force: true });
  }, [path]);

  return null;
}
