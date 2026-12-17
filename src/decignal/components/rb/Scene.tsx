import type { CSSProperties, ReactNode } from "react";
import { Mini, aspect, type Piece } from "./Felt";

/** A felt piece set in a frame's margin or on its floor: x (centre) and b (bottom) in % of the frame, h its height in
 *  svh, r a tilt, dy how far it drifts as the frame arrives; desk = desktop only. */
export type Deco = { p: Piece; x: number; b: number; h: number; r?: number; dy?: number; desk?: boolean };

/**
 * One section of any page as a frame (Aarav 11-23: "every section fits its own viewport-height frame").
 *
 * The section is a scroll track; its frame (`.fx-pin`) is held at the top of the window for the length of the track,
 * exactly one window tall, and the content sits inside it (`.fx-body`, shrunk to fit by Handoff when a short window
 * cannot hold it, so nothing is ever cut above or below). `steps` > 1 holds the frame for longer and Handoff walks
 * `data-step` through 0..steps-1 as you scroll (`phone` sets a different count under 900px).
 *
 * The one transition between sections, everywhere: the next frame rises over the held one on a rounded sheet while
 * the held one settles back and dims (`--x` on the held section, `--e` on the arriving one, 0 to 1). Each section's
 * own unfolding reads `--e`, `--p` (progress through its steps) and `data-in` in its own CSS.
 */
export function Scene({
  id,
  label,
  steps = 1,
  phone,
  kind,
  className = "",
  tone,
  bg = "ground",
  deco,
  ground = false,
  children,
}: {
  id?: string;
  label?: string;
  steps?: number;
  phone?: number;
  kind: string;
  className?: string;
  tone?: string;
  /** the frame's ground in the colour rhythm: white, the warm ground, or a pale (tint) / paler-deep (deep) tone */
  bg?: "white" | "ground" | "tint" | "deep";
  deco?: Deco[];
  /** the felt hedge along the frame's floor */
  ground?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`fx ${className}`}
      data-fx={kind}
      data-bg={bg}
      aria-labelledby={label}
      style={{ ["--n" as string]: steps, ["--np" as string]: phone ?? steps, ...(tone ? { ["--fx-tone" as string]: tone } : {}) } as CSSProperties}
    >
      <div className="fx-pin">
        {deco?.length ? (
          <div className="fx-deco" aria-hidden>
            {deco.map((d, i) => (
              <span
                key={i}
                className="fx-dp"
                data-desk={d.desk || undefined}
                style={{ ["--px" as string]: d.x, ["--b" as string]: d.b, ["--h" as string]: d.h, ["--r" as string]: d.r ?? 0, ["--dy" as string]: d.dy ?? 60, ["--ar" as string]: aspect(d.p), ["--i" as string]: i } as CSSProperties}
              >
                <Mini p={d.p} i={i} seed={kind + "deco"} />
              </span>
            ))}
          </div>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ground ? <img className="fx-ground" src="/rb/strip-1x.webp" alt="" aria-hidden /> : null}
        <div className="fx-body">{children}</div>
      </div>
    </section>
  );
}

/** The steps of a held frame as a quiet rail of names, each with a fill that runs while its step is in hand (no
 *  numbering, an AI tell); a click moves the page to that step. Handoff marks the current one with data-on. */
export function StepRail({ names, className = "" }: { names: readonly string[]; className?: string }) {
  return (
    <ol className={`fx-rail ${className}`} aria-label="Steps">
      {names.map((n, i) => (
        <li key={n} data-i={i}>
          <button type="button" data-go={i}>
            {n}
            <i aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  );
}
