"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const OUT_MS = 280;
const PRE_MS = 1500;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Before paint: the counter shows on the first page of a visit only (sessionStorage), never with reduced motion. */


/**
 * The preloader, the page change and the entrances.
 * - First page of a visit: a loading counter rolls 000% to 100% while red fills the pale digits from the bottom,
 *   then the sheet lifts off the top and the page's own entrance plays (held while `html.pre`).
 * - A link to another page of the site: the page fades out (280 ms), the router swaps it, the new page fades in
 *   with its entrance. Same-page links, anchors, modified clicks, new tabs and other sites are left alone.
 * - [data-u] blocks get `.in` once they enter.
 */
/** Figures marked [data-count] roll from 0 to their own value once their block enters (text restored at the end). */
function rollCounts(root: HTMLElement) {
  const els = root.matches("[data-count]") ? [root] : Array.from(root.querySelectorAll<HTMLElement>("[data-count]"));
  for (const el of els) {
    const end = el.textContent ?? "";
    const m = end.match(/\d[\d,]*/);
    if (!m) continue;
    const to = Number(m[0].replace(/,/g, ""));
    if (!to) continue;
    const t0 = performance.now();
    const T = 1100;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / T);
      const v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      el.textContent = k < 1 ? end.replace(m[0], v.toLocaleString("en-IN")) : end;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

export function Curtain() {
  const router = useRouter();
  const path = usePathname();
  const digits = useRef<HTMLSpanElement[]>([]);
  const fill = useRef<HTMLSpanElement>(null);

  // the counter
  useEffect(() => {
    const html = document.documentElement;
    try { if(!sessionStorage.getItem("rb-pre") && !still()) html.classList.add("pre") } catch {}
    if (!html.classList.contains("pre")) return;
    try {
      sessionStorage.setItem("rb-pre", "1");
    } catch {}
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / PRE_MS);
      const e = 1 - Math.pow(1 - k, 3);
      const n = Math.round(e * 100);
      const ds = String(n).padStart(3, "0");
      ds.split("").forEach((d, i) => {
        for (const el of [digits.current[i], digits.current[i + 3]]) if (el) el.style.transform = `translateY(${-Number(d)}em)`;
      });
      if (fill.current) fill.current.style.clipPath = `inset(${100 - e * 100}% 0 0 0)`;
      if (k < 1) raf = requestAnimationFrame(tick);
      else {
        html.classList.add("pre-out");
        window.setTimeout(() => html.classList.remove("pre", "pre-out"), 720);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // page changes
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || url.pathname.startsWith("/admin")) return;
      if (still()) return;
      e.preventDefault();
      document.documentElement.classList.add("leaving");
      window.setTimeout(() => router.push(`${url.pathname}${url.search}${url.hash}`), OUT_MS);
    };
    window.addEventListener("click", onClick, true);
    return () => {window.removeEventListener("click", onClick, true); document.documentElement.classList.remove("leaving","arriving","u-on","pre","pre-out")};
  }, [router]);

  useEffect(() => {
    const html = document.documentElement;
    let done = 0;
    if (html.classList.contains("leaving")) {
      html.classList.remove("leaving");
      html.classList.add("arriving");
      window.scrollTo(0, 0);
      done = window.setTimeout(() => html.classList.remove("arriving"), 700);
    }
    // reveal blocks, and every panel (its heading rises as it enters; see rb-finish.css)
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-u]:not(.in), .rb-main > section:not(.in)"));
    if (typeof IntersectionObserver === "undefined" || still()) {
      els.forEach((el) => el.classList.add("in"));
      return () => clearTimeout(done);
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          io.unobserve(e.target);
          rollCounts(e.target as HTMLElement);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    html.classList.add("u-on");
    return () => {
      clearTimeout(done);
      io.disconnect();
    };
  }, [path]);

  const col = (i: number) => (
    <span className="rb-pre-col" ref={(el) => void (el && (digits.current[i] = el))}>
      {"0123456789".split("").map((d) => (
        <span key={d}>{d}</span>
      ))}
    </span>
  );
  return (
    <>

      <div className="rb-pre" aria-hidden>
        <p className="rb-pre-n">
          <span className="rb-pre-line">
            {col(0)}
            {col(1)}
            {col(2)}
          </span>
          <span className="rb-pre-fill" ref={fill}>
            <span className="rb-pre-line">
              {col(3)}
              {col(4)}
              {col(5)}
            </span>
          </span>
          {/* a percent sign, so the counter reads as loading and never as "zero" of anything (Aarav 11-23) */}
          <span className="rb-pre-pc">%</span>
        </p>
      </div>
    </>
  );
}
