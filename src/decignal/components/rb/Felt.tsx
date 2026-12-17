/**
 * The felt cast, recomposed (FINISH-PLAN S1). Every section object and industry stand on the site is built from
 * the same six felt pieces the hero uses (carton, coins, cone, gear, nut, tag), arranged differently per idea so
 * no two sections share a composition. Nothing new is rendered: rescale, rotate, stack and overlap only.
 *
 * A name, when given, is written on the tag itself (names live on the asset, never as a floating label).
 * Reveal: `data-u="drop"`, the pieces fall in one after another and settle (rb-finish.css). Hover: the pieces
 * lean in turn, the tag swings.
 */
import type { CSSProperties } from "react";

/** The first cast: six function objects, eyes only (the hero beam, small props). */
type Prop = "carton" | "coins" | "cone" | "gear" | "nut" | "tag";

/** The figures (11-23): felt characters with arms, feet, a running stitch and a tool of their trade, one per
 *  business function, industry and record source, so no two cards share one. Rendered in the scratchpad felt
 *  studio (fig.html); eye boxes measured from the render, `pad` is the transparent margin under the feet. */
const FIGS = {
  sales: { file: "tag", w: 733, h: 660, eyes: [[31.5, 38.1, 38.2, 46.7], [45.6, 38.5, 52.2, 47.1]], lid: "247 134 93", pad: 2.3 },
  procure: { file: "carton", w: 626, h: 415, eyes: [[34.0, 45.7, 41.9, 59.4], [52.1, 46.5, 60.0, 60.4]], lid: "100 116 236", pad: 2.2 },
  finance: { file: "coins", w: 567, h: 598, eyes: [[40.6, 23.9, 48.5, 32.7], [57.2, 24.2, 65.1, 33.0]], lid: "149 127 240", pad: 2.3 },
  ops: { file: "gear", w: 809, h: 664, eyes: [[33.5, 35.5, 39.5, 44.0], [46.2, 35.8, 52.2, 44.4]], lid: "70 206 147", pad: 2.3 },
  quality: { file: "cone", w: 663, h: 707, eyes: [[29.9, 54.1, 37.4, 62.2], [47.0, 54.6, 54.5, 62.8]], lid: "245 184 88", pad: 2.3 },
  service: { file: "nut", w: 741, h: 605, eyes: [[35.1, 32.2, 41.2, 41.0], [49.1, 32.6, 55.2, 41.4]], lid: "232 72 124", pad: 2.3 },
  distribution: { file: "parcel", w: 765, h: 386, eyes: [[32.9, 36.5, 39.4, 51.3], [46.5, 37.3, 53.0, 52.2]], lid: "92 177 228", pad: 2.3 },
  manufacturing: { file: "drum", w: 688, h: 583, eyes: [[30.3, 51.1, 37.5, 60.9], [45.5, 51.6, 52.7, 61.5]], lid: "128 149 175", pad: 2.2 },
  exports: { file: "container", w: 807, h: 531, eyes: [[34.1, 57.4, 40.2, 68.1], [48.1, 58.1, 54.2, 68.8]], lid: "246 118 103", pad: 2.3 },
  equipment: { file: "toolbox", w: 730, h: 423, eyes: [[30.7, 55.0, 37.4, 68.4], [44.8, 55.9, 51.5, 69.2]], lid: "72 166 163", pad: 2.4 },
  erp: { file: "ledger", w: 639, h: 543, eyes: [[37.2, 39.4, 44.8, 49.8], [53.3, 39.9, 60.9, 50.4]], lid: "86 95 182", pad: 2.2 },
  sheet: { file: "sheet", w: 688, h: 557, eyes: [[35.0, 12.5, 41.3, 21.6], [49.8, 12.9, 56.1, 21.9]], lid: "76 193 120", pad: 2.3 },
  docs: { file: "folder", w: 690, h: 518, eyes: [[34.6, 45.8, 41.6, 56.5], [49.3, 46.3, 56.3, 57.1]], lid: "246 164 89", pad: 2.3 },
  email: { file: "envelope", w: 709, h: 428, eyes: [[36.9, 54.2, 43.6, 67.0], [52.3, 55.1, 59.0, 67.9]], lid: "236 124 152", pad: 2.3 },
  messaging: { file: "bubble", w: 655, h: 462, eyes: [[36.6, 34.1, 44.0, 46.3], [52.2, 34.7, 59.6, 46.9]], lid: "102 227 135", pad: 2.4 },
  invoice: { file: "invoice", w: 621, h: 601, eyes: [[36.3, 14.6, 43.2, 23.0], [52.7, 14.9, 59.6, 23.3]], lid: "247 240 227", pad: 2.3 },
  // the sector cast (11-23 walkthrough: a figure of its own trade per card)
  forklift: { file: "forklift", w: 668, h: 543, eyes: [[25.1, 54.1, 32.5, 64.5], [39.2, 54.6, 46.6, 65.1]], lid: "246 165 90", pad: 1.7 },
  van: { file: "van", w: 845, h: 439, eyes: [[26.0, 30.1, 31.8, 43.1], [38.2, 30.8, 44.1, 43.8]], lid: "110 170 237", pad: 2.1 },
  rack: { file: "rack", w: 722, h: 633, eyes: [[35.4, 9.1, 41.6, 17.3], [48.7, 9.3, 54.8, 17.6]], lid: "96 138 241", pad: 1.4 },
  cnc: { file: "cnc", w: 715, h: 475, eyes: [[33.8, 22.6, 40.0, 33.4], [48.4, 23.2, 54.6, 34.0]], lid: "214 219 229", pad: 1.9 },
  ship: { file: "ship", w: 972, h: 465, eyes: [[44.8, 59.9, 50.4, 73.3], [56.4, 60.7, 61.9, 74.2]], lid: "36 64 122", pad: 1.9 },
  pump: { file: "pump", w: 702, h: 596, eyes: [[38.4, 56.9, 44.6, 65.3], [51.8, 57.4, 58.1, 65.9]], lid: "132 105 220", pad: 1.5 },
  safety: { file: "hardhat", w: 700, h: 450, eyes: [[27.9, 58.2, 35.0, 70.7], [42.7, 59.6, 49.7, 72.2]], lid: "249 205 108", pad: 2.0 },
  engineering: { file: "blueprint", w: 654, h: 537, eyes: [[35.8, 26.3, 42.4, 35.6], [50.0, 26.7, 56.6, 36.0]], lid: "92 143 232", pad: 1.7 },
  leadership: { file: "chart", w: 651, h: 473, eyes: [[26.3, 20.8, 32.6, 30.9], [39.1, 21.2, 45.4, 31.3]], lid: "107 217 224", pad: 1.9 },
  // props, no eyes: what the cast works with
  pallet: { file: "pallet", w: 417, h: 389, eyes: [], lid: "0 0 0", pad: 2.3 },
  boxes: { file: "boxes", w: 302, h: 529, eyes: [], lid: "0 0 0", pad: 2.3 },
  coinstack: { file: "coinstack", w: 448, h: 311, eyes: [], lid: "0 0 0", pad: 2.3 },
  papers: { file: "papers", w: 322, h: 150, eyes: [], lid: "0 0 0", pad: 2.0 },
  plant: { file: "plant", w: 208, h: 408, eyes: [], lid: "0 0 0", pad: 2.2 },
  spool: { file: "spool", w: 475, h: 277, eyes: [], lid: "0 0 0", pad: 2.2 },
} as const;
export type Figure = keyof typeof FIGS;
export type Piece = Prop | Figure;
const isFig = (p: Piece): p is Figure => p in FIGS;
/** The image for a piece at 1x (the 2x has no suffix). */
const adFigures = new Set("tag carton coins gear cone nut ledger sheet folder envelope bubble invoice forklift rack cnc drum ship container pump toolbox".split(" "));
export const src = (p: Piece, x2 = false) => (isFig(p) ? `/rb/${adFigures.has(FIGS[p].file) ? "ads" : "fig"}/${FIGS[p].file}${x2 ? "" : "-1x"}.webp` : `/rb/${p}${x2 ? "" : "-1x"}.webp`);
export const srcSet = (p: Piece) => `${src(p)} 1x, ${src(p, true)} 2x`;
/** x: centre in % of the width; b: bottom in % of the height; w: width in % of the width; r: degrees; f: mirrored */
type Place = { p: Piece; x: number; b: number; w: number; r?: number; z?: number; f?: boolean };

const ASPECT_PROP: Record<Prop, number> = { carton: 369 / 309, coins: 316 / 380, cone: 371 / 407, gear: 361 / 360, nut: 340 / 303, tag: 284 / 382 };
export const aspect = (p: Piece) => (isFig(p) ? FIGS[p].w / FIGS[p].h : ASPECT_PROP[p]);

/** Where each piece's two bead eyes sit, in % of its image (x0, y0, x1, y1), measured from the renders; the felt
 *  colour just above them is the lid that closes when it blinks; pad is the image's transparent margin under the
 *  felt, as a % of its height, where the contact shadow sits. */
const FACE_PROP: Record<Prop, { eyes: (readonly number[])[]; lid: string; pad: number }> = {
  carton: { eyes: [[46.1, 44, 52.6, 53.7], [59.9, 44.7, 66.7, 54.7]], lid: "102 118 238", pad: 5.2 },
  coins: { eyes: [[36.7, 26.8, 44, 33.9], [52.5, 26.6, 60.1, 33.7]], lid: "155 135 246", pad: 4.2 },
  cone: { eyes: [[44.2, 55.3, 50.9, 62.7], [60.1, 54.8, 66.8, 62.2]], lid: "245 184 89", pad: 3.9 },
  gear: { eyes: [[39.6, 26.4, 46.8, 34.7], [54.6, 24.2, 61.8, 32.5]], lid: "68 200 142", pad: 4.4 },
  nut: { eyes: [[36.5, 18.5, 43.5, 27.7], [52.9, 19.1, 60, 28.4]], lid: "249 108 146", pad: 5.3 },
  tag: { eyes: [[27.5, 44.2, 36.3, 52.4], [45.8, 44, 54.6, 51.8]], lid: "247 134 96", pad: 4.2 },
};

export const face = (p: Piece) => (isFig(p) ? FIGS[p] : FACE_PROP[p]);

/** A steady pseudo-random number in [0, 1) from a string, so every piece gets its own breath and blink timing and
 *  the server and the browser agree. */
const rnd = (t: string) => {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
};

/** The custom properties that time one character's breath and blink and place its lid and contact shadow. */
export const life = (p: Piece, seed: string) => ({
  ["--bt" as string]: `${(3.6 + rnd(seed + "b") * 1.6).toFixed(2)}s`,
  ["--bk" as string]: `${(3.5 + rnd(seed + "k") * 4).toFixed(2)}s`,
  ["--bd" as string]: `${(-rnd(seed + "d") * 7).toFixed(2)}s`,
  ["--pad" as string]: `${face(p).pad}%`,
  ["--lid" as string]: `rgb(${face(p).lid})`,
});

/** The two lids over a piece's bead eyes, placed on its image. */
export function Eyes({ p }: { p: Piece }) {
  return face(p).eyes.map(([x0, y0, x1, y1], e) => <i key={e} className="rb-eye" style={{ left: `${x0}%`, top: `${y0}%`, width: `${x1 - x0}%`, height: `${y1 - y0}%` }} />);
}

/** One felt character standing alone (footer crowd and pair, the about cast): its image, eyes, breath and lean.
 *  Layout (width, angle, entrance) goes on `.rb-mini`, which takes the place the bare image had. */
export function Mini({ p, i, seed, lazy = true, className = "" }: { p: Piece; i: number; seed: string; lazy?: boolean; className?: string }) {
  return (
    <span className={`rb-mini ${className}`} data-p={p} aria-hidden style={{ ["--i" as string]: i, ...life(p, seed + p) } as CSSProperties}>
      <span className="rb-mini-body">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src(p)} srcSet={srcSet(p)} alt="" loading={lazy ? "lazy" : undefined} decoding="async" draggable={false} />
        <Eyes p={p} />
      </span>
    </span>
  );
}

/** One composition per idea. The tag, when present, is where the name goes. */
const SETS = {
  // section objects (walkthrough 11-23: each led by the figure whose work it is, with what that figure handles)
  records: [{ p: "invoice", x: 38, b: 7, w: 40 }, { p: "papers", x: 74, b: 6, w: 30, z: 2 }, { p: "tag", x: 86, b: 6, w: 16, r: 10, z: 3 }],
  rules: [{ p: "quality", x: 40, b: 6, w: 46 }, { p: "tag", x: 80, b: 6, w: 18, r: 10, z: 3 }],
  screen: [{ p: "ops", x: 42, b: 6, w: 54 }, { p: "plant", x: 84, b: 6, w: 12, z: 2 }],
  owner: [{ p: "finance", x: 40, b: 6, w: 40 }, { p: "tag", x: 76, b: 6, w: 20, r: 8, z: 2 }],
  server: [{ p: "erp", x: 40, b: 6, w: 46 }, { p: "boxes", x: 78, b: 6, w: 13, z: 2 }, { p: "tag", x: 14, b: 6, w: 16, r: -8, z: 3 }],
  files: [{ p: "docs", x: 40, b: 6, w: 50 }, { p: "papers", x: 80, b: 6, w: 28, z: 2 }],
  messages: [{ p: "messaging", x: 42, b: 6, w: 50 }, { p: "tag", x: 82, b: 6, w: 18, r: 10, z: 3 }],
  handoff: [{ p: "procure", x: 30, b: 6, w: 42 }, { p: "sales", x: 72, b: 6, w: 38, z: 2 }],
  clock: [{ p: "manufacturing", x: 40, b: 6, w: 42 }, { p: "spool", x: 78, b: 6, w: 22, z: 2 }],
  scale: [{ p: "sales", x: 38, b: 6, w: 44 }, { p: "coinstack", x: 78, b: 6, w: 24, z: 2 }, { p: "tag", x: 12, b: 6, w: 14, r: -8, z: 3 }],
  tray: [{ p: "sheet", x: 40, b: 6, w: 46 }, { p: "boxes", x: 78, b: 6, w: 13, z: 2 }, { p: "tag", x: 90, b: 6, w: 12, r: 10, z: 3 }],
  mail: [{ p: "email", x: 42, b: 6, w: 52 }, { p: "papers", x: 82, b: 6, w: 24, z: 2 }],
  sheet: [{ p: "sheet", x: 40, b: 6, w: 46 }, { p: "plant", x: 80, b: 6, w: 12, z: 2 }, { p: "tag", x: 92, b: 6, w: 12, r: 8, z: 3 }],
  vault: [{ p: "equipment", x: 42, b: 6, w: 52 }, { p: "tag", x: 84, b: 6, w: 18, r: 8, z: 3 }],
  call: [{ p: "service", x: 40, b: 6, w: 48 }, { p: "messaging", x: 80, b: 6, w: 28, z: 2 }],
  // the systems route diagram: records, the read-only gateway, Decignal (tags large enough to carry the names)
  source: [{ p: "erp", x: 32, b: 6, w: 42 }, { p: "tag", x: 76, b: 6, w: 30, r: 8, z: 3 }],
  gateway: [{ p: "quality", x: 30, b: 6, w: 40 }, { p: "tag", x: 70, b: 6, w: 30, r: -4, z: 3 }],
  app: [{ p: "ops", x: 34, b: 6, w: 46 }, { p: "tag", x: 74, b: 6, w: 28, r: -6, z: 3 }],
  // industry stands (one per place on the estate)
  plant: [{ p: "cnc", x: 34, b: 6, w: 44 }, { p: "manufacturing", x: 72, b: 6, w: 28, z: 2 }, { p: "spool", x: 92, b: 6, w: 14, z: 3 }],
  stores: [{ p: "rack", x: 24, b: 6, w: 34 }, { p: "forklift", x: 60, b: 6, w: 38, z: 2 }, { p: "pallet", x: 89, b: 6, w: 17, z: 3 }],
  siding: [{ p: "ship", x: 38, b: 6, w: 60 }, { p: "exports", x: 82, b: 6, w: 30, z: 2 }],
  office: [{ p: "finance", x: 38, b: 6, w: 38 }, { p: "coinstack", x: 74, b: 6, w: 26, z: 2 }, { p: "tag", x: 93, b: 6, w: 11, r: -8, z: 3 }],
  gate: [{ p: "invoice", x: 38, b: 6, w: 40 }, { p: "boxes", x: 74, b: 6, w: 14, z: 2 }, { p: "tag", x: 88, b: 6, w: 14, r: 4, z: 3 }],
  service: [{ p: "pump", x: 36, b: 6, w: 48 }, { p: "equipment", x: 78, b: 6, w: 34, z: 2 }],
} satisfies Record<string, readonly Place[]>;

export type FeltKey = keyof typeof SETS;

/** Sentence case for names written on the tag: no all-caps labels, codes (C-01) stay as they are. */
const name = (s: string) => (/^[A-Z][A-Z ]{3,}$/.test(s) ? s.charAt(0) + s.slice(1).toLowerCase() : s);

export function Felt({ k, tag, at = 0, className = "" }: { k: FeltKey; tag?: string; at?: number; className?: string }) {
  const set: readonly Place[] = SETS[k];
  const first = set.findIndex((s) => s.p === "tag");
  return (
    <div className={`rb-felt ${className}`} data-k={k} data-u="drop" aria-hidden>
      <span className="rb-felt-floor" />
      {set.map((s, i) => {
        const h = (s.w / aspect(s.p)) * 1.25; // the box is 5:4, so a height in % of the height
        const style = {
          left: `${s.x - s.w / 2}%`,
          bottom: `${s.b}%`,
          width: `${s.w}%`,
          zIndex: s.z ?? 1,
          ["--r" as string]: `${s.r ?? 0}deg`,
          ["--d" as string]: `${at + i * 110}ms`,
          ["--h" as string]: `${h}%`,
          ["--i" as string]: i,
          ["--x" as string]: s.x - 50,
          ...life(s.p, k + i),
        } as CSSProperties;
        const write = Boolean(tag) && i === first;
        return (
          <span key={i} className="rb-felt-pc" data-p={s.p} data-f={s.f || undefined} style={style}>
            <span className="rb-felt-body">
              <span className="rb-felt-face">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src(s.p)} srcSet={srcSet(s.p)} alt="" draggable={false} loading="lazy" decoding="async" />
                <Eyes p={s.p} />
                {write ? (
                  <b className="rb-felt-name" style={{ ["--n" as string]: Math.max(4, ...name(tag ?? "").split(/\s+/).map((x) => x.length)) }}>
                    {name(tag ?? "")}
                  </b>
                ) : null}
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
