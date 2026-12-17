"use client";

import { ArrowRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "@/decignal/components/v3/Go";
import {reelNav} from "@/data/reel";
const V3_NAV={logoAria:"RivinityADS home",ctaHref:reelNav.cta.href,ctaCompact:reelNav.cta.label};

/** The nav (after Qora, 11-23): a floating pill of frosted glass, the name on the left and a round red menu button
 *  on the right. Past the top it condenses into a smaller droplet with a soft squish; the menu opens by stretching
 *  the same glass down into a panel, links settling in one by one. A link to the page you are on glides to the top (SmoothScroll) and closes the menu ("v3:top"). */
export function Nav({ deferPath = false }: { deferPath?: boolean }) {
  const live = usePathname();
  const path = deferPath ? "" : live;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);

  // the menu closes when the path changes (set during render, not in an effect)
  const [seen, setSeen] = useState(live);
  if (seen !== live) {
    setSeen(live);
    setOpen(false);
  }
  // never hides: past the top it condenses into a smaller droplet (data-small), and grows back near the top
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = box.current;
        if (!el) return;
        if (scrollY > 120) el.dataset.small = "";
        else delete el.dataset.small;
      });
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => {
      removeEventListener("scroll", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  useEffect(() => {
    const close = () => setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    };
    addEventListener("v3:top", close);
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => {
      removeEventListener("v3:top", close);
      removeEventListener("keydown", key);
      removeEventListener("pointerdown", away);
    };
  }, []);

  const here = (href: string) =>
    path === href || (href !== "/" && path.startsWith(`${href}/`))
      ? "page"
      : undefined;
  const routes = [...reelNav.links,reelNav.login];

  return (
    <header className="rb-nav" data-open={open || undefined} ref={box}>
      <div className="rb-nav-pill">
        <div className="rb-nav-bar">
          <Link
            href="/"
            className="rb-mark"
            aria-label={V3_NAV.logoAria}
            data-place="RivinityADS"
          >
            RivinityADS
          </Link>
          <button
            type="button"
            className="rb-nav-menu"
            aria-expanded={open}
            aria-controls="rb-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span aria-hidden>
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>
        <nav
          className="rb-menu"
          id="rb-menu"
          aria-label="Main"
          aria-hidden={!open}
        >
          <div className="rb-menu-in">
            <ul>
              {routes.map((r, i) => (
                <li key={r.href} style={{ ["--i" as string]: i }}>
                  <Link
                    href={r.href}
                    aria-current={here(r.href)}
                    tabIndex={open ? 0 : -1}
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div
              className="rb-menu-foot"
              style={{ ["--i" as string]: routes.length }}
            >
              <Link
                className="rb-btn"
                href={V3_NAV.ctaHref}
                data-cta="menu"
                tabIndex={open ? 0 : -1}
              >
                {V3_NAV.ctaCompact}
                <ArrowRight aria-hidden size={15} strokeWidth={2} />
              </Link>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
